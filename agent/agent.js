/* ===== Note Things 助理測試版（agent/build.py 把這支接在 v15.html 後面，產生 agent.html；主線與 v15 都不動） =====
   老師（Gemini 語音）同時是生活助理：
   ・他請老師辦事 → 老師呼叫 assistant（背景執行）→ 這裡的代理人（Claude＋工具）規劃、動手、做完回報。
   ・回覆一律「動畫＋語音」：代理人的結果畫成動畫卡（時鐘、時間軸、清單、字卡、信封…），再交給老師用說的轉述；
     沒開語音時用手機內建語音念。畫面上不放回覆文字（字幕列也藏起來）。
   ・寄出、刪除、付款一律先問：代理人只能「準備」，要他說好或按同意才真的做。
   ・主動功能（參考 Meta 的個人代理人 Muse）：到時提醒、沒做完再追一次、早安簡報、晚間回顧、習慣打卡、每天幫他查某件事。
   ・手機專屬：震動、通知、鬧鐘、計時器、加進手機行事曆、分享；App 外殼有 window.NativeAgent 時改用原生（關掉 App 也會響、桌面小工具會更新）。
   資料只存在這台裝置的 localStorage（ag_ 開頭）。 */
(()=>{
'use strict';
if(window.__agent)return;
/* 助理（agent）只給手機版（12/15 Richard）：手機 App，或手機瀏覽器（螢幕短邊 < 600）。平板、電腦都不開助理，無語音文字老師照常 */
const PHONE=(()=>{try{const u=navigator.userAgent||'';if(/NoteThingsV15/.test(u))return true;return /Android|iPhone|iPod/i.test(u)&&Math.min(screen.width,screen.height)<600;}catch(e){return false;}})();
const LSG=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v;}catch(e){return d;}};
const LSS=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
const J=(k,d)=>{try{const v=JSON.parse(LSG(k,'null'));return v==null?d:v;}catch(e){return d;}};
const JS=(k,v)=>LSS(k,JSON.stringify(v));
const ckey=()=>LSG('ntut_claude_key','').trim();
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const conv=t=>{try{return S2T.conv(String(t||''));}catch(e){return String(t||'');}};
const log=(a,b)=>{try{Ev.add(a,b);}catch(e){}};
const N=()=>window.NativeAgent||null;
const p2=n=>String(n).padStart(2,'0');
const WK='日一二三四五六';
const A={on:true,busy:0,hist:[],pending:null,ver:'1.0'};window.__agent=A;

/* ---------------- 1. 資料：待辦／提醒／行程／讀書計畫／筆記／習慣／例行事項／記憶 ---------------- */
const DB={
  all(){return J('ag_items',[]);},
  save(L){JS('ag_items',L);try{Widget.push();}catch(e){}},
  get(id){return DB.all().find(x=>x.id===id)||null;},
  add(o){const L=DB.all();const it=Object.assign({id:'i'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),created:Date.now(),done:false},o);L.push(it);DB.save(L);Sched.native(it);return it;},
  put(id,f){const L=DB.all();const it=L.find(x=>x.id===id);if(!it)return null;Object.assign(it,f);DB.save(L);Sched.native(it);return it;},
  del(ids){const s=new Set(ids);const L=DB.all();L.filter(x=>s.has(x.id)).forEach(x=>{try{N()&&N().cancel(x.id);}catch(e){}});DB.save(L.filter(x=>!s.has(x.id)));}
};
const Mem={all(){return J('ag_mem',[]);},add(f){f=String(f||'').trim().slice(0,160);if(!f)return;const L=Mem.all().filter(x=>x.f!==f);L.push({f,t:Date.now()});JS('ag_mem',L.slice(-40));},
  del(q){q=String(q||'');const L=Mem.all();const k=L.filter(x=>!x.f.includes(q)&&!q.includes(x.f));JS('ag_mem',k);return L.length-k.length;}};
/* 時間：代理人用「本地時間字串」2026-12-15T15:00 溝通，程式轉成毫秒 */
const parseT=s=>{if(s==null||s==='')return null;if(typeof s==='number')return s;const m=String(s).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/);if(!m){const t=Date.parse(s);return isNaN(t)?null:t;}
  return new Date(+m[1],+m[2]-1,+m[3],m[4]!=null?+m[4]:9,m[5]!=null?+m[5]:0).getTime();};
const fmtT=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())+'T'+p2(d.getHours())+':'+p2(d.getMinutes());};
const hm=ms=>{const d=new Date(ms);return p2(d.getHours())+':'+p2(d.getMinutes());};
const dayLabel=ms=>{const d=new Date(ms),t=new Date();const d0=new Date(d.getFullYear(),d.getMonth(),d.getDate()),t0=new Date(t.getFullYear(),t.getMonth(),t.getDate());const k=Math.round((d0-t0)/864e5);
  return k===0?'今天':k===1?'明天':k===2?'後天':k===-1?'昨天':(d.getMonth()+1)+'/'+d.getDate()+'（'+WK[d.getDay()]+'）';};
const rel=ms=>{const m=Math.round((ms-Date.now())/60000);if(m<=0)return '現在';if(m<60)return '還有 '+m+' 分鐘';const h=Math.floor(m/60);if(h<24)return '還有 '+h+' 小時'+(m%60?' '+(m%60)+' 分':'');return '還有 '+Math.round(h/24)+' 天';};
const nextRepeat=(at,rep)=>{if(!rep)return null;const d=new Date(at);let n=0;do{n++;if(rep==='daily')d.setDate(d.getDate()+1);else if(rep==='weekly')d.setDate(d.getDate()+7);else if(rep==='weekdays'){d.setDate(d.getDate()+1);while(d.getDay()===0||d.getDay()===6)d.setDate(d.getDate()+1);}else if(rep==='monthly')d.setMonth(d.getMonth()+1);else return null;}while(d.getTime()<=Date.now()&&n<400);return d.getTime();};
const brief=it=>{const o={id:it.id,kind:it.kind,title:it.title};if(it.at)o.at=fmtT(it.at);if(it.end)o.end=fmtT(it.end);if(it.repeat)o.repeat=it.repeat;if(it.done)o.done=true;if(it.note)o.note=String(it.note).slice(0,120);if(it.kind==='habit')o.streak=Habit.streak(it);if(it.kind==='checklist')o.items=(it.items||[]).map(x=>(x.ok?'[x] ':'[ ] ')+x.text).slice(0,20);if(it.kind==='trip')o.days=(it.days||[]).length;if(it.kind==='expense'){o.amount=it.amount;o.category=it.category;}if(it.kind==='note'||it.kind==='cards')o.size=(it.body||'').length||((it.cards||[]).length+' 張');return o;};

/* ---------------- 2. 代理人（Claude＋工具）：規劃、動手、最後用 reply 交出「要說的話＋動畫」 ---------------- */
const VIS_DESC='動畫卡。type 擇一：reminder（一件提醒／鬧鐘：title、at）、timeline（有時間的多件事，行程／讀書計畫／今日簡報：title、items[{time,text,sub}]）、list（沒有時間的重點或結果：title、items[{text,sub}]）、cards（字卡：title、cards[{q,a}]）、email（信件草稿：to、subject、body）、done（做完一件小事：title、sub）、ask（要問他問題：title、options[字串，2～4 個]）、weather（天氣：title、items[{time,text}]）、trip（旅遊行程表：id＝plan_trip 回傳的 id）、checklist（清單：id＝checklist 回傳的 id）、spend（花費：title、items[{text,amount}]）、compare（比較：title、options[{name,price,pros,cons,pick}]）、route（路線：title、to、mode）。所有文字都要短，每項 18 字內，最多 7 項。';
const TOOLS=[
 {name:'add_item',description:'新增一件事。kind：reminder（到時提醒）、task（待辦，可有期限 at）、event（行程，有開始 at 與結束 end）、note（筆記）、habit（每天要做的習慣，at 是每天檢查的時間）。at／end 用本地時間 2026-12-15T15:00。repeat：daily、weekdays、weekly、monthly 或不填。',
  input_schema:{type:'object',properties:{kind:{type:'string',enum:['reminder','task','event','note','habit']},title:{type:'string'},at:{type:'string'},end:{type:'string'},repeat:{type:'string'},note:{type:'string'}},required:['kind','title']}},
 {name:'update_item',description:'修改一件事（改時間、改名稱、標成完成 done=true）。',input_schema:{type:'object',properties:{id:{type:'string'},title:{type:'string'},at:{type:'string'},end:{type:'string'},repeat:{type:'string'},note:{type:'string'},done:{type:'boolean'}},required:['id']}},
 {name:'list_items',description:'查詢已存的事。可用 kind、from、to（本地時間）、q（關鍵字）篩選；預設不含已完成。',input_schema:{type:'object',properties:{kind:{type:'string'},from:{type:'string'},to:{type:'string'},q:{type:'string'},include_done:{type:'boolean'}}}},
 {name:'delete_items',description:'刪除事項。不會立刻刪：會先問他，他同意才刪。',input_schema:{type:'object',properties:{ids:{type:'array',items:{type:'string'}},why:{type:'string'}},required:['ids']}},
 {name:'make_plan',description:'把讀書計畫或多步驟的安排一次排進去（每段一件，會到時提醒）。',input_schema:{type:'object',properties:{title:{type:'string'},sessions:{type:'array',items:{type:'object',properties:{title:{type:'string'},at:{type:'string'},minutes:{type:'integer'}},required:['title','at']}}},required:['title','sessions']}},
 {name:'save_note',description:'存一則筆記（整理好的重點、照片內容、清單）。tags 可留空。',input_schema:{type:'object',properties:{title:{type:'string'},body:{type:'string'},tags:{type:'array',items:{type:'string'}}},required:['title','body']}},
 {name:'make_cards',description:'做一組字卡並存起來（照片講義、單字、重點）。',input_schema:{type:'object',properties:{title:{type:'string'},cards:{type:'array',items:{type:'object',properties:{q:{type:'string'},a:{type:'string'}},required:['q','a']}}},required:['title','cards']}},
 {name:'draft_email',description:'準備一封信。不會寄出：會先給他看並問他，他同意才打開郵件 App（還是由他按寄出）。',input_schema:{type:'object',properties:{to:{type:'string'},subject:{type:'string'},body:{type:'string'}},required:['subject','body']}},
 {name:'add_routine',description:'設定主動例行事項。type：morning（每天早安簡報：今天行程、待辦、天氣、考試倒數）、evening（每天晚間回顧：問他今天做完什麼，沒做完的移到明天）、watch（每天幫他上網查一件事，有新消息才說；detail 寫要查什麼）。time 用 HH:MM。',
  input_schema:{type:'object',properties:{type:{type:'string',enum:['morning','evening','watch']},time:{type:'string'},detail:{type:'string'}},required:['type','time']}},
 {name:'remember',description:'記住他的長期資訊（科目、考試日期、習慣、喜好、弱點）。forget=true 代表忘掉含這段文字的記憶。',input_schema:{type:'object',properties:{fact:{type:'string'},forget:{type:'boolean'}},required:['fact']}},
 {name:'phone',description:'手機動作。action：alarm（設鬧鐘，time HH:MM）、timer（計時，seconds）、calendar（加進手機行事曆：title、at、end、place）、share（分享文字給其他 App：text）、weather（取得目前位置的天氣，回傳給你）。',
  input_schema:{type:'object',properties:{action:{type:'string',enum:['alarm','timer','calendar','share','weather']},time:{type:'string'},seconds:{type:'integer'},title:{type:'string'},at:{type:'string'},end:{type:'string'},place:{type:'string'},text:{type:'string'}},required:['action']}},
 {name:'plan_trip',description:'規劃旅遊或出遊行程並存起來（之後可以改）。days 每天依時間排 stops；move 是到這站的交通（walk、train、bus、car、flight、bike、boat）與 mins 分鐘。packing 打包清單；budget 預算項目。需要時先用 web_search 查營業時間、交通、票價。',
  input_schema:{type:'object',properties:{title:{type:'string'},place:{type:'string'},start:{type:'string'},days:{type:'array',items:{type:'object',properties:{date:{type:'string'},theme:{type:'string'},stops:{type:'array',items:{type:'object',properties:{time:{type:'string'},name:{type:'string'},what:{type:'string'},move:{type:'string'},mins:{type:'integer'}},required:['name']}}},required:['stops']}},packing:{type:'array',items:{type:'string'}},budget:{type:'array',items:{type:'object',properties:{item:{type:'string'},cost:{type:'number'}}}},currency:{type:'string'},remind:{type:'boolean'}},required:['title','days']}},
 {name:'checklist',description:'建立或更新一份可以打勾的清單（購物、打包、搬家、辦手續的步驟）。id 有給就更新那份；check 是要打勾的項目文字。',input_schema:{type:'object',properties:{id:{type:'string'},title:{type:'string'},kind:{type:'string',enum:['shop','pack','steps','todo']},items:{type:'array',items:{type:'string'}},check:{type:'array',items:{type:'string'}}},required:['title']}},
 {name:'expense',description:'記一筆花費，或查花費統計（summary=true，可給 month 如 2026-12）。',input_schema:{type:'object',properties:{amount:{type:'number'},what:{type:'string'},category:{type:'string'},at:{type:'string'},summary:{type:'boolean'},month:{type:'string'}}}},
 {name:'directions',description:'準備導航路線（到哪裡、怎麼去），畫面會給他開始導航的按鈕。mode：walk、transit、drive、bike。',input_schema:{type:'object',properties:{to:{type:'string'},from:{type:'string'},mode:{type:'string'}},required:['to']}},
 {name:'reply',description:'最後一定要呼叫這個交出結果（呼叫後就結束）。say：老師要用說的轉述給他的話，口語、一兩句、40 字內，不要念清單；visual：'+VIS_DESC,
  input_schema:{type:'object',properties:{say:{type:'string'},visual:{type:'object',properties:{type:{type:'string'},title:{type:'string'},sub:{type:'string'},at:{type:'string'},to:{type:'string'},subject:{type:'string'},body:{type:'string'},items:{type:'array',items:{type:'object',properties:{time:{type:'string'},text:{type:'string'},sub:{type:'string'}}}},cards:{type:'array',items:{type:'object',properties:{q:{type:'string'},a:{type:'string'}}}},options:{type:'array',items:{type:'string'}}},required:['type']}},required:['say','visual']}}
];
const SYS=`你是學生手機裡的生活助理代理人，替他處理日常瑣事。一律用繁體中文、台灣用語。
做法：
1. 看懂他要什麼，用工具直接做完，不要反問能自己決定的細節（時間沒說清楚就挑合理的，例如「晚上」＝20:00，「等一下」＝30 分鐘後，並在 say 裡講你挑的時間）。真的缺關鍵資訊才用 reply 的 visual.type=ask 問他。
2. 相對時間（明天、下週三、兩小時後）一律以「現在時間」換算成本地時間 2026-12-15T15:00 格式。
3. 需要最新資訊（新聞、營業時間、價格、天氣以外的即時資料）就用 web_search，只講結論。
4. 寄信、刪除、付款、任何對外送出的動作都不能自己完成：draft_email、delete_items 只會「準備」，回覆時在 say 裡問他要不要（例如「信寫好了，要幫你寄嗎？」）。付款一律不做，告訴他要自己付。
5. 他提到長期有用的資訊（考試日期、科目、習慣、喜好）就用 remember 記下。
6. 讀書計畫要具體：每段 25～90 分鐘、標明內容，避開已有行程。
7. 旅遊用 plan_trip（先查清楚再排，交通時間要合理，每天不要太滿），回覆 visual 用 trip；購物、打包、辦事步驟用 checklist；記帳用 expense；比較選項用 compare 卡；要去某地就用 directions。
8. 最後一定呼叫 reply：say 是老師要說的一兩句（口語、40 字內、不念清單，畫面會有動畫）；visual 是一張動畫卡，內容要短。不要輸出其他文字。`;
/* 模型（他 12/15 說的）：日常簡單的事用 Haiku，複雜的（旅遊、規劃、比較、查資料、看照片）用 Sonnet；不用 Opus */
const HARD=/旅遊|旅行|出國|自由行|行程規劃|機票|住宿|訂房|景點|比較|比價|哪個好|推薦|研究|分析|讀書計畫|複習計畫|規劃|安排一整|預算|搬家|報告|簡報|每日查詢|早安簡報/;
const MODEL=(task,img)=>LSG('ag_model','')==='smart'||img||HARD.test(String(task||''))?'claude-sonnet-5-5':'claude-haiku-5-5';
const PRICE={'claude-haiku-5-5':[0.10,0.50,0.01],'claude-sonnet-5-5':[2,10,0.10]};
function addUsage(m,u){if(!u)return;const P=PRICE[m]||PRICE['claude-haiku-5-5'];const usd=((u.input_tokens||0)*P[0]+(u.cache_creation_input_tokens||0)*P[0]*1.25+(u.cache_read_input_tokens||0)*P[2]+(u.output_tokens||0)*P[1])/1e6
  +(((u.server_tool_use||{}).web_search_requests||0)*0.01);const d=new Date(),k=d.getFullYear()+'-'+p2(d.getMonth()+1);const all=J('ag_usage',{});const r=all[k]||{usd:0,n:0};r.usd+=usd;r.n++;all[k]=r;JS('ag_usage',all);return usd;}
function ctx(){const now=Date.now(),d=new Date();const L=DB.all().filter(x=>!x.done&&x.kind!=='note'&&x.kind!=='cards');
  const soon=L.filter(x=>x.at&&x.at>now-36e5&&x.at<now+7*864e5).sort((a,b)=>a.at-b.at).slice(0,14).map(brief);
  const loose=L.filter(x=>!x.at).slice(0,8).map(brief);const rt=J('ag_routines',[]);
  return '現在時間：'+fmtT(now)+'（星期'+WK[d.getDay()]+'，時區 '+(Intl.DateTimeFormat().resolvedOptions().timeZone||'本地')+'）\n'
    +'他的長期資訊：'+(Mem.all().map(x=>x.f).join('；')||'（還沒有）')+'\n'
    +'接下來 7 天：'+(soon.length?JSON.stringify(soon):'（沒有）')+'\n沒有時間的待辦／習慣：'+(loose.length?JSON.stringify(loose):'（沒有）')+'\n'
    +'例行事項：'+(rt.length?JSON.stringify(rt):'（沒有）')+(N()?'\n這支手機有原生功能（鬧鐘、通知、行事曆可直接設）。':'');}
async function api(body,signal){const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal,headers:{'x-api-key':ckey(),'anthropic-version':'2023-06-01','content-type':'application/json','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify(body)});
  let j=null;try{j=await r.json();}catch(e){}if(!r.ok){const msg=(j&&j.error&&j.error.message)||('HTTP '+r.status);const e=new Error(msg);e.status=r.status;throw e;}return j;}
/* 一次任務：最多 8 輪工具。web_search 是伺服器工具（pause_turn 就接著送）；被拒就拿掉再試一次 */
async function runAgent(task,opt){opt=opt||{};if(!ckey())return {say:'這台裝置還沒設定助理功能的金鑰，請到設定裡填好。',visual:{type:'list',title:'還沒設定金鑰',items:[{text:'到設定填 Claude 金鑰'}]}};
  const m=MODEL(task,opt.img),ac=new AbortController(),tmo=setTimeout(()=>ac.abort(),90000);let useWeb=LSG('ag_web','1')!=='0';
  const prior=A.hist.slice(-6).map(h=>({role:'user',content:'（之前的請求）'+h.task+'\n（你當時的回覆）'+h.say}));
  const msgs=[{role:'user',content:[{type:'text',text:(prior.length?prior.map(p=>p.content).join('\n')+'\n\n':'')+ctx()+'\n\n他現在說：'+task}].concat(opt.img?[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:opt.img}}]:[])}];
  let out=null,usd=0;const acts=[];
  try{for(let round=0;round<8&&!out;round++){
    const tools=TOOLS.concat(useWeb?[{type:'web_search_20260318',name:'web_search',max_uses:3}]:[]);
    const body={model:m,max_tokens:4000,system:[{type:'text',text:SYS,cache_control:{type:'ephemeral'}}],tools,messages:msgs,output_config:{effort:'low'}};
    let j;try{j=await api(body,ac.signal);}catch(e){if(useWeb&&e.status===400&&/web_search|tool/i.test(e.message)){useWeb=false;round--;continue;}throw e;}
    usd+=addUsage(m,j.usage)||0;msgs.push({role:'assistant',content:j.content});
    if(j.stop_reason==='pause_turn')continue;
    const uses=(j.content||[]).filter(b=>b.type==='tool_use');
    if(!uses.length){const t=(j.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('').trim();out={say:t.slice(0,80)||'好了。',visual:{type:'done',title:t.slice(0,30)||'完成'}};break;}
    const res=[];for(const u of uses){if(u.name==='reply'){out=u.input||{};continue;}let r;try{r=await Tools[u.name](u.input||{},acts);}catch(e){r={error:String(e&&e.message||e)};}
      res.push({type:'tool_result',tool_use_id:u.id,content:JSON.stringify(r).slice(0,6000)});}
    if(out)break;msgs.push({role:'user',content:res});}
  }finally{clearTimeout(tmo);}
  if(!out)out={say:'我處理到一半卡住了，可以再說一次嗎？',visual:{type:'list',title:'沒有完成',items:[{text:'再說一次你要做的事'}]}};
  out.say=conv(out.say||'');if(out.visual)out.visual=JSON.parse(conv(JSON.stringify(out.visual)));
  A.hist.push({task:String(task).slice(0,200),say:String(out.say).slice(0,200)});if(A.hist.length>12)A.hist=A.hist.slice(-12);
  log('助理','完成 US$'+usd.toFixed(4)+'：'+String(task).slice(0,30));out.usd=usd;out.acts=acts;return out;}

/* 工具實作（在手機上跑） */
const Tools={
  add_item(a,acts){const it=DB.add({kind:a.kind||'task',title:String(a.title||'').slice(0,80),at:parseT(a.at),end:parseT(a.end),repeat:a.repeat||'',note:a.note||''});acts.push('add');return {ok:true,id:it.id,at:it.at?fmtT(it.at):null};},
  update_item(a,acts){const f={};['title','repeat','note'].forEach(k=>{if(a[k]!=null)f[k]=a[k];});if(a.at!=null)f.at=parseT(a.at),f.fired=0,f.nudged=0;if(a.end!=null)f.end=parseT(a.end);
    if(a.done===true){const it=DB.get(a.id);if(it&&it.kind==='habit'){Habit.check(it);acts.push('habit');return {ok:true,streak:Habit.streak(DB.get(a.id))};}
      if(it&&it.repeat&&it.at){f.at=nextRepeat(it.at,it.repeat);f.fired=0;f.nudged=0;}else f.done=true;}
    const it=DB.put(a.id,f);acts.push('update');return it?{ok:true,item:brief(it)}:{error:'找不到這個 id'};},
  list_items(a){const from=parseT(a.from),to=parseT(a.to),q=String(a.q||'');let L=DB.all().filter(x=>(a.include_done||!x.done)&&(!a.kind||x.kind===a.kind)&&(!from||(x.at&&x.at>=from))&&(!to||(x.at&&x.at<=to))&&(!q||(x.title+(x.note||'')+(x.body||'')).includes(q)));
    L.sort((x,y)=>(x.at||9e15)-(y.at||9e15));return {count:L.length,items:L.slice(0,30).map(x=>Object.assign(brief(x),x.kind==='note'?{body:String(x.body||'').slice(0,400)}:{}))};},
  delete_items(a){const ids=(a.ids||[]).filter(id=>DB.get(id));if(!ids.length)return {error:'找不到要刪的'};A.pending={kind:'delete',ids,why:a.why||''};return {staged:true,count:ids.length,titles:ids.map(id=>DB.get(id).title),note:'還沒刪，等他同意'};},
  make_plan(a,acts){const ids=[];(a.sessions||[]).slice(0,40).forEach(s=>{const at=parseT(s.at);const it=DB.add({kind:'task',plan:a.title,title:String(s.title||'').slice(0,60),at,end:at&&s.minutes?at+s.minutes*60000:null});ids.push(it.id);});acts.push('plan');return {ok:true,count:ids.length};},
  save_note(a,acts){const it=DB.add({kind:'note',title:a.title,body:String(a.body||'').slice(0,8000),tags:a.tags||[]});acts.push('note');return {ok:true,id:it.id};},
  make_cards(a,acts){const it=DB.add({kind:'cards',title:a.title,cards:(a.cards||[]).slice(0,60)});acts.push('cards');return {ok:true,id:it.id,count:it.cards.length};},
  draft_email(a){A.pending={kind:'email',to:a.to||'',subject:a.subject||'',body:a.body||''};return {staged:true,note:'草稿已準備，還沒寄，等他同意'};},
  add_routine(a,acts){const L=J('ag_routines',[]).filter(r=>!(r.type===a.type&&(a.type!=='watch'||r.detail===a.detail)));L.push({type:a.type,time:/^\d{1,2}:\d{2}$/.test(a.time||'')?a.time:(a.type==='evening'?'21:30':'07:30'),detail:a.detail||'',id:'r'+Date.now().toString(36)});JS('ag_routines',L);acts.push('routine');try{Widget.push();}catch(e){}return {ok:true,routines:L};},
  plan_trip(a,acts){const days=(a.days||[]).slice(0,14).map(d=>({date:d.date||'',theme:d.theme||'',stops:(d.stops||[]).slice(0,12).map(x=>({time:x.time||'',name:String(x.name||'').slice(0,40),what:String(x.what||'').slice(0,60),move:x.move||'',mins:+x.mins||0}))}));
    const it=DB.add({kind:'trip',title:a.title,place:a.place||'',start:a.start||(days[0]&&days[0].date)||'',days,packing:(a.packing||[]).slice(0,40),budget:(a.budget||[]).slice(0,20),currency:a.currency||'NT$'});
    if(a.packing&&a.packing.length){const c=DB.add({kind:'checklist',sub:'pack',title:(a.title||'旅行')+' 打包',items:a.packing.slice(0,40).map(t=>({text:String(t).slice(0,30),ok:false})),trip:it.id});DB.put(it.id,{pack:c.id});}
    if(a.remind){days.forEach(d=>{const s=d.stops[0];if(s&&d.date){const at=parseT(d.date+'T'+(s.time||'08:00'));if(at)DB.add({kind:'reminder',title:(a.title||'')+'：'+s.name,at:at-30*60000,trip:it.id});}});}
    acts.push('trip');return {ok:true,id:it.id};},
  checklist(a,acts){let it=a.id?DB.get(a.id):DB.all().find(x=>x.kind==='checklist'&&x.title===a.title&&!x.done);
    if(!it)it=DB.add({kind:'checklist',sub:a.kind||'todo',title:a.title,items:[]});const items=(it.items||[]).slice();
    (a.items||[]).forEach(t=>{t=String(t).slice(0,30);if(t&&!items.some(x=>x.text===t))items.push({text:t,ok:false});});
    (a.check||[]).forEach(t=>{const x=items.find(y=>y.text===t||y.text.includes(t));if(x)x.ok=true;});
    DB.put(it.id,{items:items.slice(0,60),title:a.title||it.title});acts.push('checklist');return {ok:true,id:it.id,left:items.filter(x=>!x.ok).length};},
  expense(a,acts){if(a.summary){const mo=a.month||Habit.key().slice(0,7);const L=DB.all().filter(x=>x.kind==='expense'&&Habit.key(new Date(x.at)).startsWith(mo));const by={};L.forEach(x=>{by[x.category||'其他']=(by[x.category||'其他']||0)+x.amount;});
      return {month:mo,total:L.reduce((s,x)=>s+x.amount,0),by,count:L.length};}
    if(!(+a.amount>0))return {error:'需要金額'};const it=DB.add({kind:'expense',title:a.what||'花費',amount:+a.amount,category:a.category||'其他',at:parseT(a.at)||Date.now(),done:true});acts.push('expense');return {ok:true,id:it.id};},
  directions(a,acts){const mode={walk:'walking',transit:'transit',drive:'driving',bike:'bicycling'}[a.mode]||'transit';
    A.route={to:a.to,from:a.from||'',mode:a.mode||'transit',url:'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(a.to)+(a.from?'&origin='+encodeURIComponent(a.from):'')+'&travelmode='+mode};acts.push('route');return {ok:true,note:'畫面會給他開始導航的按鈕'};},
  remember(a){if(a.forget)return {ok:true,removed:Mem.del(a.fact)};Mem.add(a.fact);return {ok:true};},
  async phone(a,acts){const n=N();
    if(a.action==='alarm'){const t=String(a.time||'');const m=t.match(/(\d{1,2}):(\d{2})/);if(!m)return {error:'time 要 HH:MM'};
      if(n&&n.setAlarm){n.setAlarm(+m[1],+m[2],String(a.title||'鬧鐘'));acts.push('alarm');return {ok:true,native:true};}
      const d=new Date();d.setHours(+m[1],+m[2],0,0);if(d.getTime()<=Date.now())d.setDate(d.getDate()+1);const it=DB.add({kind:'reminder',title:a.title||'鬧鐘',at:d.getTime(),alarm:true});acts.push('alarm');return {ok:true,native:false,id:it.id,note:'App 開著時會響'};}
    if(a.action==='timer'){const s=Math.max(5,Math.min(86400,+a.seconds||60));if(n&&n.setTimer){n.setTimer(s,String(a.title||'計時'));acts.push('timer');return {ok:true,native:true};}
      const it=DB.add({kind:'reminder',title:a.title||'計時結束',at:Date.now()+s*1000,alarm:true,timer:s});acts.push('timer');return {ok:true,native:false,id:it.id};}
    if(a.action==='calendar'){const at=parseT(a.at),end=parseT(a.end)||(at?at+36e5:null);if(!at)return {error:'需要 at'};
      if(n&&n.calendar){n.calendar(JSON.stringify({title:a.title||'',begin:at,end,place:a.place||''}));acts.push('calendar');return {ok:true,native:true};}
      const f=t=>{const d=new Date(t);return d.getUTCFullYear()+p2(d.getUTCMonth()+1)+p2(d.getUTCDate())+'T'+p2(d.getUTCHours())+p2(d.getUTCMinutes())+'00Z';};
      A.openUrl='https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(a.title||'')+'&dates='+f(at)+'/'+f(end)+(a.place?'&location='+encodeURIComponent(a.place):'');acts.push('calendar');return {ok:true,native:false,note:'會在畫面上給他一個「加入行事曆」的按鈕'};}
    if(a.action==='share'){A.shareText=String(a.text||'').slice(0,4000);return {ok:true,note:'畫面上會出現分享按鈕'};}
    if(a.action==='weather')return await Weather.get();
    return {error:'不支援'};}
};

/* 天氣（早安簡報用）：要他同意位置權限；用 Open-Meteo（免金鑰）。沒權限就回報拿不到 */
const Weather={async get(){try{const pos=await new Promise((ok,no)=>{if(N()&&N().location){try{const s=JSON.parse(N().location()||'null');if(s&&s.lat)return ok({coords:{latitude:s.lat,longitude:s.lon}});}catch(e){}}
      if(!navigator.geolocation)return no(new Error('沒有定位'));navigator.geolocation.getCurrentPosition(ok,no,{timeout:8000,maximumAge:36e5});});
    const la=pos.coords.latitude.toFixed(2),lo=pos.coords.longitude.toFixed(2);
    const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+la+'&longitude='+lo+'&current=temperature_2m,precipitation,weather_code&hourly=temperature_2m,precipitation_probability&forecast_days=1&timezone=auto');const j=await r.json();
    const h=(j.hourly||{});const pick=[8,12,16,20].map(H=>({time:p2(H)+':00',temp:h.temperature_2m&&h.temperature_2m[H],rain:h.precipitation_probability&&h.precipitation_probability[H]}));
    return {now:j.current,hours:pick};}catch(e){return {error:'拿不到天氣（沒有位置權限或沒網路）'};}}};

/* 習慣打卡 */
const Habit={key:d=>{d=d||new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());},
  check(it){const L=DB.all();const x=L.find(y=>y.id===it.id);if(!x)return;x.log=Array.from(new Set((x.log||[]).concat(Habit.key()))).slice(-400);DB.save(L);},
  streak(it){const s=new Set(it.log||[]);let n=0;const d=new Date();if(!s.has(Habit.key(d)))d.setDate(d.getDate()-1);while(s.has(Habit.key(d))){n++;d.setDate(d.getDate()-1);}return n;},
  week(it){const s=new Set(it.log||[]);const out=[];const d=new Date();d.setDate(d.getDate()-6);for(let i=0;i<7;i++){out.push({d:WK[d.getDay()],ok:s.has(Habit.key(d))});d.setDate(d.getDate()+1);}return out;}};

/* ---------------- 3. 動畫卡：所有回覆都畫成動畫（自己畫的線條圖示，不用表情符號） ---------------- */
const ICON={
  bell:'<path d="M12 3a6 6 0 0 1 6 6v4l2 3H4l2-3V9a6 6 0 0 1 6-6z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
  card:'<rect x="3" y="6" width="14" height="12" rx="2.5"/><path d="M7 3h11a3 3 0 0 1 3 3v9"/>',
  mail:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="M7.5 12.5l3 3 6-6.5"/>',
  ask:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.2v.1"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>',
  share:'<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  route:'<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
  coin:'<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.5-.8-1.5-1.2-2.8-1.2-1.7 0-2.8.8-2.8 2s1.1 1.6 2.8 2 2.8.8 2.8 2-1.1 2-2.8 2c-1.3 0-2.4-.4-2.9-1.3M12 6.5V8M12 16v1.5"/>',
  bag:'<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  scale:'<path d="M12 4v16M6 20h12M4 8h16"/><path d="M4 8l-2.5 6a3 3 0 0 0 5 0zM20 8l-2.5 6a3 3 0 0 0 5 0z"/>',
  focus:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
  quiz:'<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 9l1.5 1.5L12 8M8 15.5l1.5 1.5L12 14.5M14.5 9.5H17M14.5 16H17"/>',
  cam:'<path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  plan:'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3M8 17h6"/>',
  spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'
};
const svgI=(k,cls)=>'<svg class="agi '+(cls||'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICON[k]||ICON.spark).replace(/<(path|rect|circle)/g,'<$1 pathLength="1"')+'</svg>';
const V={el:null,t:null,
  root(){if(V.el&&V.el.isConnected)return V.el;const r=document.createElement('div');r.id='agv';r.setAttribute('aria-live','polite');document.body.append(r);V.el=r;return r;},
  clear(fast){const r=V.root();clearTimeout(V.t);const c=r.querySelector('.agc');const off=()=>{r.classList.remove('on');document.body.classList.remove('agshow');};if(!c){off();return;}if(fast){c.remove();off();return;}c.classList.add('out');document.body.classList.remove('agshow');setTimeout(()=>{c.remove();if(!r.querySelector('.agc'))off();},380);},
  show(vis,o){o=o||{};vis=vis||{type:'done',title:'好了'};if(!o.confirm&&!o.fire&&Board.put(vis)){V.clear(true);return null;}const r=V.root();r.querySelectorAll('.agc').forEach(c=>c.remove());clearTimeout(V.t);
    const c=document.createElement('section');c.className='agc t-'+(vis.type||'done');c.setAttribute('aria-label',vis.title||'助理');
    c.innerHTML='<button class="agx" type="button" aria-label="關閉">'+svgI('x')+'</button>'+V.body(vis,o);r.append(c);r.classList.add('on');document.body.classList.add('agshow');
    c.querySelector('.agx').onclick=()=>{if(A.pending&&o.confirm)Confirm.answer(false,true);V.clear();};
    V.wire(c,vis,o);try{navigator.vibrate&&navigator.vibrate(o.buzz||18);}catch(e){}
    if(!o.stay&&!o.confirm)V.t=setTimeout(()=>V.clear(),+(LSG('ag_hold','26'))*1000);return c;},
  items(vis,max){return (vis.items||[]).slice(0,max||7).map(x=>typeof x==='string'?{text:x}:x||{});},
  body(v,o){const t=esc(v.title||''),T=v.type;const I=(k,i)=>'style="--i:'+i+'"';
    if(T==='working')return '<div class="agwk"><span></span><span></span><span></span></div><h3 class="agw">'+t+'</h3>';
    if(T==='reminder'){const at=parseT(v.at)||Date.now();const d=new Date(at);const ha=((d.getHours()%12)+d.getMinutes()/60)*30,ma=d.getMinutes()*6;
      return '<div class="agclk"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="rim" cx="60" cy="60" r="52" pathLength="1"/>'+Array.from({length:12},(_,i)=>'<line class="tk" style="--i:'+i+'" x1="60" y1="12" x2="60" y2="'+(i%3?17:20)+'" transform="rotate('+i*30+' 60 60)"/>').join('')
        +'<line class="hh" x1="60" y1="60" x2="60" y2="34" style="--a:'+ha+'deg"/><line class="mh" x1="60" y1="60" x2="60" y2="20" style="--a:'+ma+'deg"/><circle cx="60" cy="60" r="3.2" class="hub"/></svg>'
        +'<div class="agbig">'+hm(at)+'</div><div class="agsub">'+esc(dayLabel(at))+'・'+esc(rel(at))+'</div></div><h3 class="agw">'+t+'</h3>'+(v.sub?'<p class="agw2">'+esc(v.sub)+'</p>':'')+(o.fire?V.fireBtns(o.fire):'');}
    if(T==='timeline'||T==='weather')return '<header>'+svgI(T==='weather'?'sun':'cal','draw')+'<h3 class="agw">'+t+'</h3></header><ol class="agtl">'+V.items(v).map((x,i)=>'<li '+I(0,i)+'><b>'+esc(x.time||'')+'</b><i></i><span>'+esc(x.text||'')+(x.sub?'<small>'+esc(x.sub)+'</small>':'')+'</span></li>').join('')+'</ol>';
    if(T==='list')return '<header>'+svgI('list','draw')+'<h3 class="agw">'+t+'</h3></header><ul class="agls">'+V.items(v).map((x,i)=>'<li '+I(0,i)+'><em>'+(i+1)+'</em><span>'+esc(x.text||'')+(x.sub?'<small>'+esc(x.sub)+'</small>':'')+'</span></li>').join('')+'</ul>';
    if(T==='cards'){const cs=(v.cards||[]).slice(0,30);return '<header>'+svgI('card','draw')+'<h3 class="agw">'+t+'</h3><small class="agn">1 / '+cs.length+'</small></header><div class="agfc" tabindex="0" aria-label="點一下翻面"><div class="in"><div class="f">'+esc((cs[0]||{}).q||'')+'</div><div class="b">'+esc((cs[0]||{}).a||'')+'</div></div></div><div class="agrow"><button type="button" data-c="prev">上一張</button><button type="button" data-c="flip" class="pri">翻面</button><button type="button" data-c="next">下一張</button></div>';}
    if(T==='email')return '<div class="agenv"><svg viewBox="0 0 160 100" aria-hidden="true"><rect class="env" x="6" y="22" width="148" height="72" rx="8" pathLength="1"/><path class="flap" d="M8 26l72 44 72-44" pathLength="1"/><g class="ltr"><rect x="22" y="8" width="116" height="58" rx="5"/><path d="M34 22h70M34 32h86M34 42h60" pathLength="1"/></g></svg></div>'
      +'<h3 class="agw">'+esc(v.subject||v.title||'')+'</h3>'+(v.to?'<p class="agw2">給 '+esc(v.to)+'</p>':'')+'<div class="agmail">'+esc(String(v.body||'').slice(0,600))+'</div>'+(o.confirm?V.confirmBtns('打開郵件寄出'):'');
    if(T==='ask')return '<header>'+svgI('ask','draw')+'<h3 class="agw">'+t+'</h3></header><div class="agopt">'+(v.options||[]).slice(0,4).map((x,i)=>'<button type="button" '+I(0,i)+' data-o="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>';
    if(T==='habit'){const w=v.week||[];return '<header>'+svgI('check','draw')+'<h3 class="agw">'+t+'</h3></header><div class="aghb">'+w.map((x,i)=>'<div '+I(0,i)+' class="'+(x.ok?'ok':'')+'"><i></i><small>'+esc(x.d)+'</small></div>').join('')+'</div><div class="agbig sm">連續 '+(+v.streak||0)+' 天</div>'+(o.fire?V.fireBtns(o.fire,'今天做到了'):'');}
    if(T==='delete')return '<header>'+svgI('list','draw')+'<h3 class="agw">'+t+'</h3></header><ul class="agls del">'+V.items(v).map((x,i)=>'<li '+I(0,i)+'><em></em><span>'+esc(x.text||'')+'</span></li>').join('')+'</ul>'+(o.confirm?V.confirmBtns('刪除'):'');
    if(T==='focus')return '<div class="agfo"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="bg" cx="60" cy="60" r="52"/><circle class="pg" cx="60" cy="60" r="52" pathLength="1"/></svg><b>25:00</b></div><h3 class="agw">'+t+'</h3><p class="agw2">手機放旁邊，時間到我會叫你</p><div class="agrow"><button type="button" data-fc="stop">結束</button><button type="button" data-fc="pause" class="pri">暫停</button></div>';
    if(T==='trip'){const tr=DB.get(v.id)||DB.all().filter(x=>x.kind==='trip').sort((a,b)=>b.created-a.created)[0];if(!tr)return '<h3 class="agw">找不到行程</h3>';
      return '<header>'+svgI('route','draw')+'<h3 class="agw">'+esc(tr.title)+'</h3>'+(tr.place?'<small class="agn">'+esc(tr.place)+'</small>':'')+'</header>'
        +((tr.days||[]).length>1?'<nav class="agtabs">'+tr.days.map((d,i)=>'<button type="button" data-d="'+i+'" class="'+(i?'':'on')+'">第 '+(i+1)+' 天</button>').join('')+'</nav>':'')
        +'<div class="agtrip">'+V.tripDay(tr,0)+'</div><div class="agrow">'+(tr.pack?'<button type="button" data-t="pack">'+svgI('list')+'打包清單</button>':'')+((tr.budget||[]).length?'<button type="button" data-t="budget">'+svgI('coin')+'預算</button>':'')+'</div>';}
    if(T==='checklist'){const it=DB.get(v.id)||DB.all().filter(x=>x.kind==='checklist').sort((a,b)=>b.created-a.created)[0];if(!it)return '<h3 class="agw">找不到清單</h3>';const its=it.items||[],done=its.filter(x=>x.ok).length;
      return '<header>'+svgI(it.sub==='shop'?'bag':'list','draw')+'<h3 class="agw">'+esc(it.title)+'</h3><small class="agn">'+done+' / '+its.length+'</small></header><div class="agbar"><i style="--p:'+(its.length?done/its.length:0)+'"></i></div>'
        +'<ul class="agck" data-id="'+esc(it.id)+'">'+its.slice(0,40).map((x,i)=>'<li '+I(0,Math.min(i,12))+' class="'+(x.ok?'ok':'')+'" data-k="'+i+'"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7.5 12.5l3 3 6-6.5" pathLength="1"/></svg><span>'+esc(x.text)+'</span></li>').join('')+'</ul>';}
    if(T==='spend'){const its=V.items(v,8);const mx=Math.max(1,...its.map(x=>+x.amount||0));const tot=its.reduce((a,x)=>a+(+x.amount||0),0);
      return '<header>'+svgI('coin','draw')+'<h3 class="agw">'+t+'</h3></header><div class="agbig sm" data-count="'+Math.round(+v.total||tot)+'">0</div><ul class="agsp">'+its.map((x,i)=>'<li '+I(0,i)+'><span>'+esc(x.text||'')+'</span><i style="--p:'+((+x.amount||0)/mx)+'"></i><b>'+Math.round(+x.amount||0).toLocaleString()+'</b></li>').join('')+'</ul>';}
    if(T==='compare'){const op=(v.options||[]).slice(0,3);return '<header>'+svgI('scale','draw')+'<h3 class="agw">'+t+'</h3></header><div class="agcmp n'+op.length+'">'+op.map((o,i)=>'<div '+I(0,i)+' class="'+(o.pick?'pick':'')+'"><b>'+esc(o.name||'')+'</b>'+(o.price?'<em>'+esc(o.price)+'</em>':'')
        +(o.pros?'<p class="pro">'+esc(o.pros)+'</p>':'')+(o.cons?'<p class="con">'+esc(o.cons)+'</p>':'')+(o.pick?'<small>推薦</small>':'')+'</div>').join('')+'</div>';}
    if(T==='route'){const rt=A.route||{};return '<div class="agroute"><svg viewBox="0 0 200 90" aria-hidden="true"><path class="rp" d="M20 70 C 60 70, 60 20, 100 30 S 150 70, 180 22" pathLength="1"/><circle class="a" cx="20" cy="70" r="6"/><circle class="b" cx="180" cy="22" r="7"/><circle class="mv" r="4"><animateMotion dur="2.6s" repeatCount="indefinite" path="M20 70 C 60 70, 60 20, 100 30 S 150 70, 180 22"/></circle></svg></div>'
        +'<h3 class="agw">'+esc(v.title||rt.to||'')+'</h3><p class="agw2">'+esc({walk:'走路',transit:'大眾運輸',drive:'開車',bike:'騎車'}[rt.mode||v.mode]||'')+'</p>'+(rt.url?'<div class="agrow"><button type="button" class="pri" data-go="1">'+svgI('route')+'開始導航</button></div>':'');}
    return '<div class="agok">'+svgI('check','big draw')+'</div><h3 class="agw">'+t+'</h3>'+(v.sub?'<p class="agw2">'+esc(v.sub)+'</p>':'');},
  tripDay(tr,k){const d=(tr.days||[])[k]||{stops:[]};const MV={walk:'步行',train:'火車',bus:'公車',car:'開車',flight:'飛機',bike:'騎車',boat:'船',metro:'捷運'};
    return '<div class="agday">'+(d.date||d.theme?'<p class="agw2">'+esc([d.date,d.theme].filter(Boolean).join('・'))+'</p>':'')+'<ol class="agstops">'+d.stops.map((x,i)=>(i&&(x.move||x.mins)?'<li class="mv" style="--i:'+(i*2-1)+'"><i></i><small>'+esc(MV[x.move]||x.move||'')+(x.mins?' '+x.mins+' 分':'')+'</small></li>':'')
      +'<li class="st" style="--i:'+(i*2)+'"><b>'+esc(x.time||'')+'</b><i></i><span>'+esc(x.name)+(x.what?'<small>'+esc(x.what)+'</small>':'')+'</span></li>').join('')+'</ol></div>';},
  caption(text){const c=V.root().querySelector('.agc:not(.t-working)');if(!c){try{Text.put(String(text).replace(/^（[^）]*）/,''));}catch(e){}return;}let p=c.querySelector('.agsay');if(!p){p=document.createElement('p');p.className='agsay';const h=c.querySelector('.agrow');h?c.insertBefore(p,h):c.append(p);}p.textContent=String(text).replace(/^（[^）]*）/,'');},
  confirmBtns(yes){return '<div class="agrow cf"><button type="button" data-y="0">取消</button><button type="button" data-y="1" class="pri">'+esc(yes)+'</button></div>';},
  fireBtns(f,done){return '<div class="agrow cf"><button type="button" data-f="snooze">10 分鐘後</button><button type="button" data-f="done" class="pri">'+esc(done||'知道了')+'</button></div>';},
  wire(c,v,o){c.querySelectorAll('[data-y]').forEach(b=>b.onclick=()=>Confirm.answer(b.dataset.y==='1',true));
    c.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{V.clear();A.ask(b.dataset.o);});
    c.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{const f=o.fire;V.clear();if(!f)return;if(b.dataset.f==='snooze')DB.put(f.id,{at:Date.now()+6e5,fired:0,nudged:0});else Sched.ack(f.id);});
    c.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const tr=DB.get(v.id)||DB.all().filter(x=>x.kind==='trip').sort((a,b)=>b.created-a.created)[0];if(!tr)return;c.querySelectorAll('[data-d]').forEach(x=>x.classList.toggle('on',x===b));const box=c.querySelector('.agtrip');box.classList.add('sw');setTimeout(()=>{box.innerHTML=V.tripDay(tr,+b.dataset.d);box.classList.remove('sw');},200);});
    c.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const tr=DB.get(v.id)||DB.all().filter(x=>x.kind==='trip').sort((a,b)=>b.created-a.created)[0];if(!tr)return;
      if(b.dataset.t==='pack')V.show({type:'checklist',id:tr.pack},{stay:true});else V.show({type:'spend',title:'預算',items:(tr.budget||[]).map(x=>({text:x.item,amount:x.cost}))},{stay:true});});
    const ck=c.querySelector('.agck');if(ck)ck.onclick=e=>{const li=e.target.closest('li');if(!li)return;const it=DB.get(ck.dataset.id);if(!it)return;const k=+li.dataset.k;const items=(it.items||[]).slice();items[k].ok=!items[k].ok;DB.put(it.id,{items});li.classList.toggle('ok',items[k].ok);
      const dn=items.filter(x=>x.ok).length;c.querySelector('.agn').textContent=dn+' / '+items.length;c.querySelector('.agbar i').style.setProperty('--p',items.length?dn/items.length:0);try{navigator.vibrate&&navigator.vibrate(10);}catch(_){}};
    const cnt=c.querySelector('[data-count]');if(cnt){const to=+cnt.dataset.count,t0=performance.now();const f=now=>{const k=Math.min(1,(now-t0)/900),e=1-Math.pow(1-k,3);cnt.textContent=Math.round(to*e).toLocaleString();if(k<1)requestAnimationFrame(f);};requestAnimationFrame(f);}
    c.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{const rt=A.route;if(!rt)return;try{if(N()&&N().maps)N().maps(JSON.stringify(rt));else open(rt.url,'_blank');}catch(e){open(rt.url,'_blank');}});
    if(v.type==='cards'){const cs=(v.cards||[]).slice(0,30);let i=0,fl=false;const fc=c.querySelector('.agfc'),inn=fc.querySelector('.in'),n=c.querySelector('.agn');
      const set=k=>{i=(k+cs.length)%cs.length;fl=false;inn.classList.remove('fl');inn.classList.add('sw');setTimeout(()=>{fc.querySelector('.f').textContent=cs[i].q;fc.querySelector('.b').textContent=cs[i].a;n.textContent=(i+1)+' / '+cs.length;inn.classList.remove('sw');},180);};
      const flip=()=>{fl=!fl;inn.classList.toggle('fl',fl);};fc.onclick=flip;
      c.querySelector('[data-c=flip]').onclick=flip;c.querySelector('[data-c=next]').onclick=()=>set(i+1);c.querySelector('[data-c=prev]').onclick=()=>set(i-1);}
    if(A.openUrl||A.shareText){const row=document.createElement('div');row.className='agrow';
      if(A.openUrl){const u=A.openUrl;const b=document.createElement('button');b.type='button';b.className='pri';b.innerHTML=svgI('cal')+'加入行事曆';b.onclick=()=>open(u,'_blank');row.append(b);}
      if(A.shareText){const s=A.shareText;const b=document.createElement('button');b.type='button';b.innerHTML=svgI('share')+'分享';b.onclick=()=>Phone.share(s);row.append(b);}
      c.append(row);A.openUrl=null;A.shareText=null;}}
};

/* ---------------- 4. 說出來：有開語音就交給老師說；沒有就用手機內建語音 ---------------- */
/* 無語音模式（原本的安靜模式）：不出聲，結果用動畫＋文字 */
/* 12/15 他：平板的安靜模式是老師照樣出聲（聽得到），只是學生不用說話 → 無語音（不連 Live、文字老師）只在手機；平板維持原本的安靜模式 */
const PHONE_NV=()=>{try{return /NoteThingsV15/.test(navigator.userAgent)||Math.min(screen.width,screen.height)<600;}catch(e){return false;}};
const NV=()=>!!(window.__quiet&&__quiet.on)&&PHONE_NV();window.__agMute=NV;
setInterval(()=>{const nv=NV();if(nv&&!A._nv){try{const L=window.__qlive?__qlive():{};if(L.want&&window.__qstop)__qstop();}catch(e){}}A._nv=nv;document.body.classList.toggle('agnv',nv);let h=0;if(nv){const q=document.getElementById('qPanel');if(q&&!q.classList.contains('moved')){const c=getComputedStyle(q);if(c.display!=='none'&&c.visibility!=='hidden'){const r=q.getBoundingClientRect();if(r.height>4)h=Math.round(r.height+8);}}}
  if(h!==A._qp){A._qp=h;document.body.style.setProperty('--agqp',h+'px');}},400);
/* 結果直接畫在動畫畫板上（12/15 Richard：計畫、行程這類不要另外跳出卡片，直接在原本的動畫視窗呈現）。
   要點按的（寄信／刪除確認、選項、清單打勾、翻字卡、專注計時）才留在卡片。 */
const Board={
  ok(){return typeof window.__v15scene==='function';},
  cut(t,n){t=String(t==null?'':t).replace(/\s+/g,' ').trim();return t.length>(n||22)?t.slice(0,(n||22)-1)+'…':t;},
  reveal(id,n){const st=[];for(let k=1;k<=n;k++)st.push({caption:'',do:[{set:id,shown:k}]});return st;},
  table(title,head,rows,extra){rows=rows.filter(r=>r.some(Boolean)).slice(0,14);if(!rows.length)return null;
    const actors=[{id:'tb',type:'table',head,rows}].concat(extra||[]);return {title,actors,steps:[{caption:'',do:[]}]};},
  spec(v){const T=v.type,t=Board.cut(v.title||'',24),C=Board.cut,its=V.items(v,8);
    if(T==='timeline'||T==='weather'){const sub=its.some(x=>x.sub);return Board.table(t,sub?['時間','事項','備註']:['時間','事項'],its.map(x=>sub?[C(x.time,14),C(x.text),C(x.sub,16)]:[C(x.time,14),C(x.text)]));}
    if(T==='list'){const L=its.map(x=>C(x.text,26)+(x.sub?'（'+C(x.sub,16)+'）':''));if(!L.length)return null;return {title:t,actors:[{id:'l',type:'list',items:L}],steps:[{caption:'',do:[]}]};}
    if(T==='spend'){const tot=its.reduce((a,x)=>a+(+x.amount||0),0);const sp=Board.table(t,['項目','金額'],its.map(x=>[C(x.text,16),'$'+(+x.amount||0).toLocaleString()]),[{id:'tt',type:'text',text:'**合計 $'+tot.toLocaleString()+'**',size:1.2,show:false}]);if(sp)sp.steps.push({caption:'',do:[{show:'tt'}]});return sp;}
    if(T==='compare'){const op=(v.options||[]).slice(0,4);if(!op.length)return null;return {title:t,actors:[{id:'cd',type:'cards',items:op.map(o=>({title:(o.pick?'推薦 ':'')+C(o.name,12)+(o.price?' '+C(o.price,10):''),text:[o.pros?'＋'+C(o.pros,20):'',o.cons?'－'+C(o.cons,20):''].filter(Boolean).join('\n')})),hl:(op.find(o=>o.pick)||{}).name?((o=>(o.pick?'推薦 ':'')+C(o.name,12)+(o.price?' '+C(o.price,10):''))(op.find(o=>o.pick))):undefined}],steps:[{caption:'',do:[]}]};}
    if(T==='trip'){const tr=DB.get(v.id)||DB.all().filter(x=>x.kind==='trip').sort((a,b)=>b.created-a.created)[0];if(!tr)return null;const rows=[];
      (tr.days||[]).forEach((d,i)=>(d.stops||[]).forEach((x,j)=>rows.push([j?'':'第 '+(i+1)+' 天',C(x.time,8),C(x.name,14),C(x.what,18)])));
      const ex=[];if((tr.budget||[]).length){const tot=tr.budget.reduce((a,x)=>a+(+x.cost||+x.amount||0),0);if(tot>0)ex.push({id:'bd',type:'text',text:'預算約 **'+(tr.currency||'NT$')+tot.toLocaleString()+'**',show:false});}
      const sp=Board.table(C(tr.title,24),['天','時間','地點','做什麼'],rows,ex);if(sp&&ex.length)sp.steps.push({caption:'',do:[{show:'bd'}]});return sp;}
    if(T==='reminder'){const at=parseT(v.at)||Date.now();return {title:t||'提醒',actors:[{id:'tm',type:'text',text:'**'+hm(at)+'**',size:3,align:'center'},{id:'dl',type:'text',text:dayLabel(at)+'・'+rel(at),align:'center'},{id:'ti',type:'text',text:C(v.title||'提醒',24),size:1.3,align:'center'}],steps:[{caption:'',do:[]}]};}
    if(T==='done'){return {title:t||'好了',actors:[{id:'d',type:'text',text:'**'+C(v.title||'好了',24)+'**',size:1.6,align:'center'}].concat(v.sub?[{id:'s',type:'text',text:C(v.sub,40),align:'center'}]:[]),steps:[{caption:'',do:[]}]};}
    if(T==='route'){const rt=A.route||{};const its2=[rt.to||v.to,rt.mins?rt.mins+' 分鐘':'',rt.km?rt.km+' 公里':''].filter(Boolean);return {title:t||'路線',actors:[{id:'p',type:'process',items:['現在位置'].concat([C(v.to||rt.to||'目的地',12)])},{id:'i',type:'text',text:its2.slice(1).join('・')||'點「導航」用地圖 App 開',align:'center'}],steps:[{caption:'',do:[]}]};}
    return null;},
  put(v){if(!v||!Board.ok())return false;let sp=null;try{sp=Board.spec(v);}catch(e){console.warn('[agent] board',e);}if(!sp)return false;
    try{const ok=window.__v15scene(sp);if(ok){A.last=v;try{window.__agBoardHook&&__agBoardHook(v);}catch(e){}}return !!ok;}catch(e){console.warn('[agent] board',e);return false;}}
};
A.Board=Board;
const Voice={
  teacher(text){try{return !!(window.__agentSay&&window.__agentSay(text));}catch(e){return false;}},
  tts(text){try{if(LSG('ag_tts','1')==='0')return;const s=window.speechSynthesis;if(!s)return;s.cancel();const u=new SpeechSynthesisUtterance(String(text).replace(/[（(][^）)]*[）)]/g,''));u.lang='zh-TW';u.rate=1.05;
      const vs=s.getVoices().filter(v=>/zh[-_](TW|Hant)/i.test(v.lang));if(vs.length)u.voice=vs[0];s.speak(u);}catch(e){}},
  /* 結果：老師在線上就請他轉述（他會用自己的聲音、口氣）；否則手機語音直接念 */
  say(text,kind){if(!text)return;if(NV()){V.caption(text);return;}const tag=kind==='remind'?'（提醒）':kind==='brief'?'（主動簡報）':'（助理回報）';
    if(Voice.teacher(tag+text+'\n用一兩句口語自然地說給他聽，不要念清單，也不要提到「助理」或「系統」。'))return;Voice.tts(text);}
};

/* ---------------- 5. 需要同意的動作（寄信、刪除）：他說好或按同意才做 ---------------- */
const Confirm={
  show(){const p=A.pending;if(!p)return false;
    if(p.kind==='email')V.show({type:'email',title:p.subject,subject:p.subject,to:p.to,body:p.body},{confirm:true});
    else if(p.kind==='delete')V.show({type:'delete',title:'要刪掉這 '+p.ids.length+' 件嗎？',items:p.ids.map(id=>DB.get(id)).filter(Boolean).map(x=>({text:x.title}))},{confirm:true});
    return true;},
  answer(ok,tapped){const p=A.pending;A.pending=null;if(!p)return {result:'現在沒有等他同意的事'};
    if(!ok){V.show({type:'done',title:'好，取消了'});if(tapped)Voice.say('好，取消了。');return {result:'已取消'};}
    if(p.kind==='delete'){const n=p.ids.length;DB.del(p.ids);V.show({type:'done',title:'刪掉 '+n+' 件'});if(tapped)Voice.say('已經刪掉 '+n+' 件。');return {result:'已刪除 '+n+' 件'};}
    if(p.kind==='email'){const u='mailto:'+encodeURIComponent(p.to||'')+'?subject='+encodeURIComponent(p.subject||'')+'&body='+encodeURIComponent(p.body||'');
      try{if(N()&&N().mail)N().mail(JSON.stringify(p));else location.href=u;}catch(e){location.href=u;}
      V.show({type:'done',title:'郵件 App 打開了',sub:'確認內容後按寄出'});if(tapped)Voice.say('郵件 App 打開了，確認內容後按寄出就好。');return {result:'已打開郵件 App，由他按寄出'};}
    return {result:'不支援'};}
};

/* ---------------- 6. 對外：老師的工具（Gemini 背景工具） ---------------- */
A.sys=()=>!PHONE?'':'\n\n你同時是他的生活助理：他請你辦日常瑣事（提醒、鬧鐘、計時、行程、待辦、讀書計畫、習慣打卡、記下或整理筆記、照片做成重點或字卡、上網查最新資訊、天氣、寫信、問今天或這週有什麼事、改或刪掉之前的安排、設定每天早上簡報或晚上回顧），就呼叫 assistant，把他的原話和需要的細節寫進 task。呼叫後只說一句很短的「好，我來處理」，然後安靜；結果會用「（助理回報）」送來，收到後用一兩句口語轉述（畫面上會有動畫，不要念清單）。'
  +'寄信、刪除這類要他同意的事：先問他，他明確說好才呼叫 confirm(ok=true)，說不要就 confirm(ok=false)。付款不做。收到「（提醒）」或「（主動簡報）」就照內容用一兩句話對他說。日常事情要講解（怎麼做、為什麼、步驟）時，照樣用 show 畫動畫講。'
  +'他回答助理的問題（例如晚間回顧問他今天做了什麼、習慣有沒有做到）時，也把回答交給 assistant。';
A.tools=()=>!PHONE?[]:[{name:'assistant',...(LSG('v15_nb_off')?{}:{behavior:'NON_BLOCKING'}),description:'把日常瑣事交給助理代理人去做（背景執行，做完會用「（助理回報）」告訴你）。',parameters:{type:'OBJECT',properties:{task:{type:'STRING',description:'他要做的事：原話＋你聽到的細節（時間、對象、內容）。'}},required:['task']}},
  {name:'confirm',...(LSG('v15_nb_off')?{}:{behavior:'NON_BLOCKING'}),description:'他對助理準備好的動作（寄信、刪除）表示同意或拒絕時呼叫。',parameters:{type:'OBJECT',properties:{ok:{type:'BOOLEAN'}},required:['ok']}}];
A.has=n=>PHONE&&(n==='assistant'||n==='confirm');
A.call=(fc,a)=>{const SIL={result:'ok',scheduling:'SILENT'};const nb=!LSG('v15_nb_off');
  if(fc.name==='confirm'){const r=Confirm.answer(a.ok===true||a.ok==='true',false);return {id:fc.id,name:fc.name,response:nb?Object.assign({},SIL,r,{scheduling:'WHEN_IDLE'}):r};}
  const task=conv(a.task||'').slice(0,600);if(!task)return {id:fc.id,name:fc.name,response:{result:'error: task 是空的'}};
  A.ask(task,{fromTeacher:true});return {id:fc.id,name:fc.name,response:nb?SIL:{result:'助理在處理了，結果會再告訴你。先說一句「好，我來處理」就停。'}};};
/* 交辦一件事（老師、打字、選項按鈕、例行事項都走這裡） */
A.ask=async(task,o)=>{o=o||{};A.busy++;document.body.classList.add('agbusy');if(!o.quiet)V.show({type:'working',title:String(task).replace(/^（[^）]*）/,'').slice(0,26)},{stay:true});
  const img=window.__v15&&__v15.lastImg&&Date.now()-__v15.lastImg.t<600000?__v15.lastImg.data:'';
  try{const r=await runAgent(task,{img:o.noImg?'':img});
    if(o.quiet&&o.onlyIfNews&&/沒有新|沒有更新|NO_NEWS/i.test(r.say||'')){V.clear(true);return r;}
    const v=r.visual||{type:'done',title:'好了'};if(v.type==='reminder'&&!v.at){const it=DB.all().filter(x=>x.at).sort((a,b)=>b.created-a.created)[0];if(it)v.at=fmtT(it.at);}
    if(A.pending)Confirm.show();else V.show(v);Voice.say(r.say,o.kind);return r;}
  catch(e){const m=String(e&&e.message||e);log('助理','失敗：'+m.slice(0,60));V.show({type:'list',title:'這次沒辦成',items:[{text:/金鑰|401|auth/i.test(m)?'金鑰無效，請到設定檢查':/abort/i.test(m)?'太久沒回應，再試一次':'連線有問題，再試一次'}]});Voice.say('這件事沒辦成，可以再說一次嗎？');}
  finally{A.busy--;if(!A.busy)document.body.classList.remove('agbusy');}};

/* ---------------- 7. 主動功能（Muse 那種）：到時提醒、追蹤、早安簡報、晚間回顧、習慣打卡、每天查新消息 ---------------- */
const Sched={
  native(it){const n=N();if(!n||!n.schedule)return;try{if(it.done||!it.at||it.kind==='note'||it.kind==='cards'||it.kind==='event'&&!it.remind){n.cancel&&n.cancel(it.id);return;}n.schedule(it.id,it.at,it.title,it.kind==='habit'?'今天做到了嗎？':dayLabel(it.at)+' '+hm(it.at));}catch(e){}},
  ack(id){const it=DB.get(id);if(!it)return;if(it.kind==='habit'){Habit.check(it);V.show({type:'habit',title:it.title,week:Habit.week(DB.get(id)),streak:Habit.streak(DB.get(id))});const nx=nextRepeat(it.at,'daily');DB.put(id,{at:nx,fired:0});return;}
    if(it.repeat&&it.at)DB.put(id,{at:nextRepeat(it.at,it.repeat),fired:0,nudged:0});else if(it.kind==='reminder')DB.put(id,{done:true});else DB.put(id,{fired:1});},
  fire(it){if(it.focus){Focus.state=null;clearInterval(Focus.t);}const late=Date.now()-it.at>15*60000;try{N()&&N().cancel&&N().cancel(it.id);}catch(e){}DB.put(it.id,{fired:Date.now()});
    if(it.kind==='habit'){V.show({type:'habit',title:it.title,week:Habit.week(it),streak:Habit.streak(it)},{fire:it,stay:true,buzz:[60,80,60]});Voice.say('該做「'+it.title+'」了，今天做到了嗎？','remind');}
    else{V.show({type:'reminder',title:it.title,at:fmtT(it.at),sub:late?'這件之前錯過了':(it.end?'到 '+hm(it.end):'')},{fire:it,stay:true,buzz:it.alarm?[300,120,300,120,300]:[80,60,80]});
      Voice.say((late?'剛才錯過一件：':'時間到了：')+it.title+(it.kind==='task'&&it.plan?'（讀書計畫「'+it.plan+'」）':''),'remind');if(it.alarm)Chime.ring();}
    if(!(N()&&N().schedule))Notify.show(it.title,dayLabel(it.at)+' '+hm(it.at),it.id);},
  /* 待辦有期限：到期前 1 小時還沒做完，追一次（Muse 的「有沒有做完」） */
  nudge(it){DB.put(it.id,{nudged:Date.now()});V.show({type:'reminder',title:it.title,at:fmtT(it.at),sub:'還沒標完成'},{fire:it,stay:true});Voice.say('「'+it.title+'」一小時後到期，做完了嗎？','remind');Notify.show('還沒做完：'+it.title,'到期 '+hm(it.at),it.id);},
  routines(){const now=new Date(),key=Habit.key(now),mins=now.getHours()*60+now.getMinutes();const done=J('ag_rdone',{});let ch=false;
    for(const r of J('ag_routines',[])){const m=String(r.time||'').match(/(\d{1,2}):(\d{2})/);if(!m)continue;const at=+m[1]*60+ +m[2];if(mins<at||mins>at+180||done[r.id]===key)continue;done[r.id]=key;ch=true;
      if(r.type==='morning')A.ask('（早安簡報）整理今天：今天的行程與待辦（照時間）、快到期的事、考試倒數，需要的話查天氣。visual 用 timeline。say 用一兩句打招呼＋最重要的一件事。',{kind:'brief',noImg:true});
      else if(r.type==='evening')A.ask('（晚間回顧）列出今天還沒標完成的待辦，用 visual.type=ask 問他哪些做完了（options 放這些待辦的名稱，最後一個放「都做完了」）。say 問他今天做得怎麼樣。',{kind:'brief',noImg:true});
      else if(r.type==='watch')A.ask('（每日查詢）上網查：'+r.detail+'。跟記憶裡上次的結果比，有新消息才回報；沒有新消息的話 say 只寫「NO_NEWS」。查完用 remember 記下這次的重點（開頭寫「查詢紀錄：」）。',{kind:'brief',noImg:true,quiet:true,onlyIfNews:true});}
    if(ch)JS('ag_rdone',done);},
  tick(){try{const now=Date.now();if(A.busy)return;
    const L=DB.all();for(const it of L){if(it.done||!it.at||it.kind==='note'||it.kind==='cards')continue;
      if(!it.fired&&it.at<=now&&now-it.at<12*36e5&&(it.kind!=='event'||it.remind)){Sched.fire(it);return;}
      if(it.kind==='task'&&!it.nudged&&!it.fired&&it.at-now<36e5&&it.at-now>50*60000&&!it.plan){Sched.nudge(it);return;}}
    Sched.routines();Widget.tick();}catch(e){console.warn('[agent] tick',e);}}
};
if(PHONE){setInterval(Sched.tick,20000);setTimeout(Sched.tick,4000);}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(Sched.tick,800);});
const Notify={async ask(){try{if(window.Notification&&Notification.permission==='default')await Notification.requestPermission();}catch(e){}},
  show(title,body,tag){try{if(N()&&N().notify){N().notify(String(tag||''),String(title),String(body||''));return;}if(!document.hidden)return;if(!window.Notification||Notification.permission!=='granted')return;
    navigator.serviceWorker&&navigator.serviceWorker.getRegistration().then(r=>r?r.showNotification(title,{body,tag,renotify:true,icon:'icon-192.png'}):new Notification(title,{body,tag}));}catch(e){}}};
const Chime={ring(){try{const C=new (window.AudioContext||window.webkitAudioContext)();[0,0.35,0.7].forEach(t=>{const o=C.createOscillator(),g=C.createGain();o.frequency.value=880;o.connect(g);g.connect(C.destination);g.gain.setValueAtTime(0,C.currentTime+t);g.gain.linearRampToValueAtTime(0.18,C.currentTime+t+0.02);g.gain.exponentialRampToValueAtTime(0.001,C.currentTime+t+0.3);o.start(C.currentTime+t);o.stop(C.currentTime+t+0.32);});setTimeout(()=>C.close(),1500);}catch(e){}}};
const Phone={share(t){try{if(N()&&N().share)return N().share(t);if(navigator.share)return navigator.share({text:t});navigator.clipboard&&navigator.clipboard.writeText(t);V.show({type:'done',title:'已複製'});}catch(e){}}};

/* ---------------- 8. 桌面小工具（原生外殼才有）與首頁「今天」 ---------------- */
const Widget={
  state(){const now=Date.now(),end=new Date();end.setHours(23,59,59,999);const L=DB.all().filter(x=>!x.done&&x.at&&x.kind!=='note'&&x.kind!=='cards');
    const up=L.filter(x=>x.at>=now-30*60000).sort((a,b)=>a.at-b.at);const today=up.filter(x=>x.at<=end.getTime());
    const hb=DB.all().filter(x=>x.kind==='habit').map(x=>({title:x.title,ok:(x.log||[]).includes(Habit.key()),streak:Habit.streak(x)}));
    return {next:up[0]?{id:up[0].id,title:up[0].title,time:hm(up[0].at),day:dayLabel(up[0].at)}:null,today:today.slice(0,5).map(x=>({id:x.id,title:x.title,time:hm(x.at)})),todayCount:today.length,habits:hb.slice(0,3),t:now};},
  push(){const s=Widget.state();try{N()&&N().widget&&N().widget(JSON.stringify(s));}catch(e){}Home.render(s);},
  tick(){const k=Math.floor(Date.now()/60000);if(k!==Widget._k){Widget._k=k;Widget.push();}}
};
/* 首頁：問候語下面一條「接下來」膠囊（點了就用動畫看今天，免費、不叫 AI） */
const Home={render(s){if(!PHONE)return;try{const idle=document.getElementById('idle');if(!idle)return;Home.modes&&Home.modes();let e=document.getElementById('agToday');
    if(!e){e=document.createElement('button');e.type='button';e.id='agToday';const h=document.getElementById('v15hello');(h&&h.parentNode===idle)?h.after(e):idle.prepend(e);e.onclick=()=>Home.today();}
    s=s||Widget.state();if(!s.next){e.innerHTML=svgI('spark')+'<span>說「明天早上八點提醒我…」試試看</span>';e.classList.add('empty');return;}
    e.classList.remove('empty');e.innerHTML=svgI('bell')+'<span><b>'+esc(s.next.time)+'</b>'+esc(s.next.title)+'</span><small>'+esc(s.next.day==='今天'?(s.todayCount>1?'今天還有 '+s.todayCount+' 件':'今天'):s.next.day)+'</small>';}catch(e){}},
  today(){const s=Widget.state();if(!s.today.length&&!s.next){V.show({type:'list',title:'今天沒有安排',items:[{text:'跟我說要提醒你什麼'}]});return;}
    const items=(s.today.length?s.today:[s.next]).map(x=>({time:x.time,text:x.title}));s.habits.forEach(h=>items.push({time:h.ok?'完成':'習慣',text:h.title,sub:'連續 '+h.streak+' 天'}));
    V.show({type:'timeline',title:s.today.length?'今天':'下一件：'+s.next.day,items});}};
/* 首頁互動模式：一排對稱的方塊，點了直接進那個模式（大部分不花 AI 錢） */
const kbFill=t=>{try{const k=document.querySelector('#v15bar [data-k=kb]');if(!document.body.classList.contains('v15kb'))k&&k.click();setTimeout(()=>{const ta=document.querySelector('#v15kb textarea');if(ta){ta.value=t;ta.dispatchEvent(new Event('input'));ta.focus();ta.setSelectionRange(t.length,t.length);}},90);}catch(e){}};
const sendNow=t=>{try{window.__qsend(t);}catch(e){try{sendText(t);}catch(_){}}};
const MODES=[
  ['cam','拍照解題',()=>{const b=document.querySelector('#v15sheet [data-u=cam]');if(b)b.click();else{const k=document.querySelector('#v15bar [data-k=cam]');k&&k.click();}}],
  ['quiz','考我三題',()=>sendNow('考我：針對我最近在學的內容出 3 題，一題一題問我，等我回答再講解。')],
  ['card','字卡複習',()=>{const c=DB.all().filter(x=>x.kind==='cards').sort((a,b)=>b.created-a.created)[0];if(c)V.show({type:'cards',title:c.title,cards:c.cards},{stay:true});else V.show({type:'list',title:'還沒有字卡',items:[{text:'拍講義照片，說「做成字卡」'},{text:'或說「把今天學的做成字卡」'}]});}],
  ['focus','專注 25 分',()=>Focus.start(25)],
  ['cal','今天的安排',()=>Home.today()],
  ['plan','排讀書計畫',()=>A.ask('幫我排接下來一週的讀書計畫：依照記得的考試日期和已有行程，每天 1～3 段。')],
  ['route','規劃出遊',()=>kbFill('幫我規劃旅遊：')],
  ['coin','記一筆花費',()=>kbFill('記帳：')]];
Home.modes=()=>{if(!PHONE)return;const idle=document.getElementById('idle');if(!idle||document.getElementById('agModes'))return;const g=document.createElement('div');g.id='agModes';g.setAttribute('role','group');g.setAttribute('aria-label','互動模式');
  g.innerHTML=MODES.map((m,i)=>'<button type="button" data-m="'+i+'" style="--i:'+i+'">'+svgI(m[0],'draw')+'<span>'+esc(m[1])+'</span></button>').join('');
  g.onclick=e=>{const b=e.target.closest('button');if(!b)return;try{navigator.vibrate&&navigator.vibrate(10);}catch(_){}MODES[+b.dataset.m][2]();};idle.append(g);};

/* 專注計時（番茄鐘）：圓環倒數動畫，可暫停、結束；時間到會提醒（App 關著也會，原生外殼） */
const Focus={t:null,
  start(min){const end=Date.now()+min*60000;const it=DB.add({kind:'reminder',title:'專注 '+min+' 分鐘結束，休息一下',at:end,focus:1});Focus.state={end,min,id:it.id,paused:0};Focus.show();},
  show(){const f=Focus.state;if(!f)return;const c=V.show({type:'focus',title:'專注中'},{stay:true});Focus.tick(c);clearInterval(Focus.t);Focus.t=setInterval(()=>{if(!c.isConnected){clearInterval(Focus.t);return;}Focus.tick(c);},1000);
    c.querySelector('[data-fc=pause]').onclick=()=>{const f=Focus.state;if(!f)return;if(f.paused){f.end=Date.now()+f.paused;f.paused=0;DB.put(f.id,{at:f.end,fired:0});}else{f.paused=f.end-Date.now();DB.put(f.id,{at:Date.now()+864e5*365});}Focus.tick(c);};
    c.querySelector('[data-fc=stop]').onclick=()=>{const f=Focus.state;Focus.state=null;clearInterval(Focus.t);if(f)DB.del([f.id]);V.show({type:'done',title:'結束專注',sub:'專注了 '+Math.max(0,Math.round((f.min*60000-(f.paused||Math.max(0,f.end-Date.now())))/60000))+' 分鐘'});};},
  tick(c){const f=Focus.state;if(!f)return;const left=f.paused||Math.max(0,f.end-Date.now()),tot=f.min*60000;const m=Math.floor(left/60000),s=Math.floor(left/1000)%60;
    const t=c.querySelector('.agfo b');if(t)t.textContent=p2(m)+':'+p2(s);const ring=c.querySelector('.agfo .pg');if(ring)ring.style.strokeDashoffset=String(1-left/tot);
    const pb=c.querySelector('[data-fc=pause]');if(pb)pb.textContent=f.paused?'繼續':'暫停';c.classList.toggle('paused',!!f.paused);if(!left&&!f.paused){Focus.state=null;clearInterval(Focus.t);}}};

/* 原生外殼呼叫：從通知／桌面小工具點進來 */
window.__agentOpen=(what,id)=>{try{if(what==='today')Home.today();else if(what==='voice'){const b=document.getElementById('vbtn');b&&b.click();}else if(what==='type'){const k=document.querySelector('#v15bar [data-k=kb]');k&&k.click();}else if(what==='cam'){const k=document.querySelector('#v15bar [data-k=cam]');k&&k.click();}
  else if(what==='item'&&id){const it=DB.get(id);if(it)Sched.fire(it);}else if(what==='done'&&id)Sched.ack(id);}catch(e){}};

/* 通知上直接按了「完成」的事 */
window.__agentNativeDone=ids=>{String(ids||'').split(',').filter(Boolean).forEach(id=>{try{Sched.ack(id);}catch(e){}});try{V.clear(true);}catch(e){}};

/* ---------------- 9. 打字優化：多行自動長高、常用開頭一鍵帶入、鍵盤頂起時跟著上移 ---------------- */
(()=>{const tryWire=()=>{const kb=document.getElementById('v15kb');if(!kb||kb.__ag)return !!kb;kb.__ag=1;const old=kb.querySelector('input'),btn=kb.querySelector('button');
    const ta=document.createElement('textarea');ta.rows=1;ta.setAttribute('enterkeyhint','send');ta.setAttribute('aria-label','輸入');ta.placeholder=PHONE?'問問題，或交代一件事…':'問問題…';ta.autocomplete='off';old.replaceWith(ta);
    /* 原本的程式用 kb.querySelector('input') 找輸入框（例如開打字列時 focus），改成多行後交給 textarea */
    const q0=kb.querySelector.bind(kb);kb.querySelector=sel=>sel==='input'?ta:q0(sel);
    const grow=()=>{ta.style.height='auto';ta.style.height=Math.min(120,ta.scrollHeight)+'px';kb.classList.toggle('has',!!ta.value.trim());};
    const chips=document.createElement('div');chips.className='agchips';if(!PHONE)chips.hidden=true;const CH=['提醒我','今天有什麼事','幫我排讀書計畫','查一下','把這張照片做成字卡','記住'];
    chips.innerHTML=CH.map(c=>'<button type="button">'+esc(c)+'</button>').join('');kb.prepend(chips);
    chips.onclick=e=>{const b=e.target.closest('button');if(!b)return;const t=b.textContent;if(t==='今天有什麼事'){ta.value='';send0('今天有什麼事？');return;}ta.value=t+(/[事記]$/.test(t)?'：':'');ta.focus();grow();};
    const send0=t=>{try{window.__qsend(t);}catch(e){try{sendText(t);}catch(_){}}try{(window.__v15&&__v15.mobile&&__v15.mobile.closeAll)&&__v15.mobile.closeAll();}catch(e){}document.body.classList.remove('v15kb');};
    const send=()=>{const t=ta.value.trim();if(!t)return;ta.value='';grow();send0(t);};
    btn.onclick=send;ta.addEventListener('input',grow);ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send();}});
    /* 鍵盤出現時（網頁版）把打字列放在鍵盤正上方 */
    const vv=window.visualViewport;if(vv){const f=()=>{const gap=Math.max(0,innerHeight-vv.height-vv.offsetTop);kb.style.transform=gap>40?'translateY(-'+Math.max(0,gap-70)+'px)':'';};vv.addEventListener('resize',f);vv.addEventListener('scroll',f);}
    /* 送出鍵：空的時候淡、有字才亮 */
    return true;};
  if(!tryWire()){const iv=setInterval(()=>{if(tryWire())clearInterval(iv);},300);setTimeout(()=>clearInterval(iv),15000);}})();

/* ---------------- 10. 設定頁：助理區塊 ---------------- */
(()=>{if(!PHONE)return;const add=()=>{const s=document.getElementById('settings');if(!s||document.getElementById('agSet'))return !!s;const d=document.createElement('section');d.id='agSet';
  d.innerHTML='<h3>生活助理</h3>'
   +'<label class="chk agsw"><input type="checkbox" id="agSmart"> 每件事都用較強的大腦（較慢、較貴；預設只有旅遊、規劃這類複雜的事才用）</label>'
   +'<label class="chk agsw"><input type="checkbox" id="agWeb"> 允許上網查資料</label>'
   +'<label class="chk agsw"><input type="checkbox" id="agTts"> 沒開語音時用手機語音念出結果</label>'
   +'<label for="agMorn">每天早安簡報（空白＝不要）</label><input type="time" id="agMorn"><label for="agEve">每天晚間回顧（空白＝不要）</label><input type="time" id="agEve">'
   +'<small id="agCost"></small><div class="agrow"><button type="button" id="agNotif">開啟通知</button><button type="button" id="agWipe">清除助理資料</button></div>';
  const pb=document.getElementById('perfBtn'),ft=pb&&pb.closest('.row');ft&&ft.parentNode===s?s.insertBefore(d,ft):s.append(d);
  const $=id=>document.getElementById(id);$('agSmart').checked=LSG('ag_model','')==='smart';$('agSmart').onchange=e=>LSS('ag_model',e.target.checked?'smart':'');
  $('agWeb').checked=LSG('ag_web','1')!=='0';$('agWeb').onchange=e=>LSS('ag_web',e.target.checked?'1':'0');
  $('agTts').checked=LSG('ag_tts','1')!=='0';$('agTts').onchange=e=>LSS('ag_tts',e.target.checked?'1':'0');
  const R=()=>J('ag_routines',[]);const rt=t=>(R().find(r=>r.type===t)||{}).time||'';$('agMorn').value=rt('morning');$('agEve').value=rt('evening');
  const setR=(t,v)=>{const L=R().filter(r=>r.type!==t);if(v)L.push({type:t,time:v,id:'r'+t});JS('ag_routines',L);};$('agMorn').onchange=e=>setR('morning',e.target.value);$('agEve').onchange=e=>setR('evening',e.target.value);
  const u=J('ag_usage',{}),d0=new Date(),k=d0.getFullYear()+'-'+p2(d0.getMonth()+1);$('agCost').textContent='本月助理花費約 US$'+((u[k]||{}).usd||0).toFixed(3)+'（'+((u[k]||{}).n||0)+' 次）';
  $('agNotif').onclick=()=>Notify.ask();$('agWipe').onclick=()=>{if(!$('agWipe').dataset.sure){$('agWipe').dataset.sure=1;$('agWipe').textContent='再按一次確定清除';return;}['ag_items','ag_mem','ag_routines','ag_rdone','ag_usage'].forEach(k=>{try{localStorage.removeItem(k);}catch(e){}});Widget.push();$('agWipe').textContent='已清除';};
  return true;};if(!add()){const iv=setInterval(()=>{if(add())clearInterval(iv);},500);setTimeout(()=>clearInterval(iv),15000);}})();

/* 開始 */
if(PHONE)setTimeout(()=>Widget.push(),600);
A.Focus=Focus;A.V=V;A.DB=DB;A.Mem=Mem;A.Sched=Sched;A.Home=Home;A.Widget=Widget;A.run=runAgent;A.Tools=Tools;A.Confirm=Confirm;A.Voice=Voice;

/* ===== 無語音模式的文字老師（12/15 Richard：無語音就不用語音、不連 Live） =====
   打字或點選 → 文字模型（簡單的用 Haiku；難的、有照片的用 Sonnet）回一小段文字（回答列上方的泡泡），
   要畫就呼叫 show（和語音老師同一條 Haiku 畫圖流程），生活瑣事交給助理。講完照樣由安靜模式產生可以點的回應。 */
const TSYS=()=>'你是學生的一對一家教老師'+(PHONE?'，同時也是他的生活助理':'')+'。他現在開著「無語音模式」：不出聲，你的回覆會用文字顯示在畫面下方，動畫顯示在上方畫板。\n'
 +'1. 回覆要很短（12/15 他：文字要少、不佔空間）：一次 1～2 句、40 字以內；細節交給動畫，不要用文字重複畫面上的內容，口語、繁體中文（台灣用語）。不要 Markdown 符號，不要 LaTeX；式子寫成一般文字（例如 x² + 3x），複雜的式子交給動畫。\n'
 +'2. 要講概念、過程、圖形、推導、步驟時，先呼叫 show 在畫板上演一段動畫（request 寫具體：主題、畫面上的東西、依序發生的步驟、要標出的數值，60～150 字），文字只講重點並配合動畫。學生要改目前這張圖時 edit 設 true。不要說「畫好了」或報幕。\n'
 +'3. 一次只教一小段，新名詞先定義；講完一段才問一個確認的小問題，然後停下等他。他答錯就換個方法再講。\n'
 +(PHONE?'4. 他要記事、提醒、鬧鐘、行事曆、讀書計畫、旅遊、記帳、上網查、寄信草稿等生活瑣事 → 呼叫 assistant（task 寫完整需求，含時間地點），之後只用一句話回應，不要重複助理會顯示的內容。\n':'')
 +'5. 不提到任何 AI 模型名稱。\n'+(()=>{try{return window.__v15deep&&__v15deep.on?__v15deep.tsys():'';}catch(e){return '';}})()+(()=>{try{return window.__quiet&&__quiet.sys?__quiet.sys():'';}catch(e){return '';}})()+(()=>{try{return window.__solve&&__solve.tsys?__solve.tsys():'';}catch(e){return '';}})();
const TTOOLS=[{name:'show',description:'在學生的畫板上播放一段教學動畫或圖解。立刻回傳，動畫會自己出現。',input_schema:{type:'object',properties:{request:{type:'string',description:'要演什麼，具體寫出主題、畫面上的東西、依序的步驟、要標的數值或式子。60～150 字。'},edit:{type:'boolean',description:'要在目前這張動畫上增加或修改時設 true。'}},required:['request']}},
 {name:'assistant',description:'交給生活助理處理日常瑣事（提醒、鬧鐘、行事曆、待辦、讀書計畫、旅遊、記帳、查資料、寄信草稿、字卡、記住他的資訊）。助理會自己用動畫顯示結果。',input_schema:{type:'object',properties:{task:{type:'string',description:'完整需求，含時間、地點、對象等細節。'}},required:['task']}}];
const Text={hist:[],gen:0,img:null,
  box(){let b=document.getElementById('agTx');const q=document.getElementById('qPanel');if(!b&&q){b=document.createElement('div');b.id='agTx';b.setAttribute('aria-live','polite');const h=document.getElementById('qHead');h&&h.nextSibling?q.insertBefore(b,h.nextSibling):q.prepend(b);}return b;},
  put(t,wait){const b=Text.box();if(!b)return;b.classList.toggle('wait',!!wait);b.textContent=t;b.scrollTop=0;},
  async send(t){t=String(t||'').trim();if(!t)return;const my=++Text.gen;
    if(!ckey()){Text.put('還沒設定 Claude 金鑰，請到設定填好。');return;}
    const img=(Text.img&&Date.now()-Text.img.t<600000?Text.img.data:'')||(()=>{try{return window.__solve&&__solve.imgFor?__solve.imgFor(t):'';}catch(e){return '';}})();Text.img=null;
    const uc=img?[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:img}},{type:'text',text:t}]:t;
    const msgs=Text.hist.slice(-12).concat([{role:'user',content:uc}]);Text.put('…',true);document.body.classList.add('agthink');
    const m=MODEL(t,img);let say='';
    try{for(let r=0;r<4;r++){const j=await api({model:m,max_tokens:900,output_config:{effort:'low'},system:[{type:'text',text:TSYS()+'\n'+ctx(),cache_control:{type:'ephemeral'}}],tools:(PHONE?TTOOLS:TTOOLS.filter(t=>t.name!=='assistant')).concat((()=>{try{return window.__solve&&__solve.ttools?__solve.ttools():[];}catch(e){return [];}})()),messages:msgs});
        addUsage(m,j.usage);if(my!==Text.gen)return;
        const tx=(j.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('').trim();if(tx){say+=(say?'\n':'')+tx;Text.put(say);}
        const uses=(j.content||[]).filter(b=>b.type==='tool_use');if(!uses.length||j.stop_reason!=='tool_use')break;
        msgs.push({role:'assistant',content:j.content});const res=[];
        for(const u of uses){let out='ok';const a=u.input||{};
          if(u.name==='show'){try{window.__v15draw&&__v15draw(a.request,a.edit===true);out='ok：動畫正在畫板上出現，文字只講重點。';}catch(e){out='error：'+e.message;}}
          else if(u.name==='assistant'){A.ask(String(a.task||t),{quiet:false}).catch(()=>{});out='ok：助理正在處理，結果會用動畫顯示。用一句話回應就好。';}
          else if(u.name==='solve_step'&&window.__solve&&__solve.ttool){try{out=await __solve.ttool(u.name,a);}catch(e){out='error：'+e.message;}}
          else out='error：沒有這個工具';
          res.push({type:'tool_result',tool_use_id:u.id,content:out});}
        msgs.push({role:'user',content:res});}
    }catch(e){if(my===Text.gen)Text.put('連線出了點問題（'+String(e.message||e).slice(0,60)+'），再送一次試試。');document.body.classList.remove('agthink');return;}
    document.body.classList.remove('agthink');if(my!==Text.gen)return;
    if(!say)say='好。';Text.put(say);
    Text.hist.push({role:'user',content:img?'（附了一張照片）'+t:t},{role:'assistant',content:say});if(Text.hist.length>16)Text.hist.splice(0,Text.hist.length-16);
    try{window.__quiet&&__quiet.turn(say,t,{turnComplete:true});}catch(e){}}
};
A.Text=Text;
/* 打字／點選：無語音模式走文字老師，其餘照舊交給語音老師 */
(function hook(k){const o=window.__qsend;if(typeof o!=='function'){if(k<40)setTimeout(()=>hook(k+1),250);return;}
  window.__qsend=function(t){if(NV()){try{Text.send(t);}catch(e){console.warn('[agent] text',e);}return;}return o.apply(this,arguments);};})(0);
/* 上傳照片：無語音模式不連 Live，先留著給下一句話用 */
window.__agImg=items=>{if(!NV())return false;try{(items||[]).forEach(it=>{if(it&&it.v)Text.img={data:it.v,t:Date.now()};});}catch(e){}Text.put('收到照片了，想問它什麼？');return true;};
})();
