/* 省錢測試版：簡短回答真的少想、還沒講完不先送（假 AI）。node lean.js [on|off] */
const {open,sleep}=require('../../app/test/h'),on=process.argv[2]!=='off';(async()=>{const a=await open({quiet:1,ls:{mic_sv:'0',...(on?{mixa_save:'1'}:{})}});let bad=0;const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'過':'錯',n,v?'':x??'');},R=[];
a.st.claude=async(b,k)=>{if(k!=='sbdraw')return null;const m=b.messages,e=m[m.length-1];R.push({u:JSON.stringify(m),e:e.role==='system'?String(e.content):''});return JSON.stringify({title:'正反器',frames:[{say:'好。',show:{a:{kind:'card',term:'正反器',def:'記一個位元'}}}],ask:'Q 會怎樣？'});};
await a.L().evaluate(()=>document.querySelector('#vbtn').click());await sleep(2000);
const wait=async(f,ms)=>{const t=Date.now();while(Date.now()-t<ms){const v=await f();if(v)return v;await sleep(80);}return null;},idle=()=>wait(()=>a.L().evaluate(()=>{const c=window.__triLive.cont;return document.body.dataset.ux==='listen'&&!!(c&&c.asked);}),9000);
/* 1 哪種回答少想 */
for(const [t,short,sj] of [['它會記住原本的值',1,'數位邏輯'],['應該是變成 1',1,'數位邏輯'],['應該是二十七',0,'數位邏輯'],['應該是變成 1',0,'微積分']]){await a.L().evaluate(x=>{window.__v15.subj=x;},sj);const n=R.length;a.say(t,true);const r=await wait(()=>R.slice(n).find(x=>x.u.includes(t)),8000);ok(sj+'「'+t+'」：'+(short&&on?'少想':'先算'),r&&(on?(short?/Go on instinct/:/work out every number/).test(r.e):!r.e),r?r.e.slice(-160)+JSON.stringify(await a.L().evaluate(()=>window.__triLog.lines.filter(x=>/想/.test(x)).slice(-4))):'沒送出');await idle();}
/* 2 停在「然後」不先送；講完整句照樣先送 */
const pre=()=>a.L().evaluate(()=>window.__triLog.lines.filter(x=>/字停住了/.test(x)).length);let p=await pre();a.say('我覺得它會先記住然後',false);await sleep(1300);let q=await pre();ok('停在「然後」'+(on?'不先送':'照舊先送'),(q-p>0)!==on,q-p);const f='我覺得它會先記住然後再輸出';let n=R.length;a.say(f,true);ok('整句有回應',await wait(()=>R.slice(n).some(x=>x.u.includes(f)),7000));await idle();
p=await pre();a.say('時脈來的時候才會改變',false);await sleep(1300);ok('講完整句照樣先送',await pre()-p>0);n=R.length;a.say('時脈來的時候才會改變',true);await sleep(1500);ok('確認後沒有多送一次',R.length===n,R.length-n);
/* 3 聲音還在就等 */
const W=await a.L().evaluate(()=>[window.__mixPre.wait('它會改變',100,300),window.__mixPre.wait('它會改變',600,300),window.__mixPre.wait('它會改變',100,1600)]);ok('聲音還在才等、最多 1.5 秒',on?W[0]>0&&!W[1]&&!W[2]:W.every(x=>!x),W);
ok('頁面沒有錯',!a.errs.length,a.errs.join(';').slice(0,300));await a.close();console.log(bad?'沒過 '+bad:'全部通過');process.exit(bad?1:0);})();
