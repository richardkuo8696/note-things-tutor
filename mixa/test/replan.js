/* 省錢測試版：答道理題少想、學生沒說要換就不收新路線、改錯字後沿用想好的、「哪裡不對」不連用（假 AI）。node replan.js */
const {open,sleep}=require('../../app/test/h');(async()=>{const a=await open({quiet:1,ls:{mic_sv:'0',mixa_save:'1'}});let bad=0;const R=[];const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'過':'錯',n,v?'':x??'');};
const SEC=['資產','負債','權益'],seg=(say,x)=>JSON.stringify(Object.assign({title:'會計',frames:[{say,show:{a:{kind:'card',term:'會計',def:say}}}]},x));
const ST={list:SEC.map((s,i)=>({fig:'店面',why:'為什麼要記'+s+'？',k:[{t:s+'是什麼',new:['名詞'+i],from:'',gap:''},{t:s+'的細節',new:['細節'+i],from:'',gap:''}]})),got:[]};
const Q=[seg('先選路線。',{ask:'走哪一條？',plans:[{name:'從零開始',secs:SEC},{name:'總覽',secs:SEC}]}),seg('店裡的東西叫資產。',{pick:1,qt:'why',ask:'為什麼桌子也算資產？'}),
 seg('對，因為以後還用得到。',{right:true,sec_done:true,qt:'spot',ask:'小明說借來的錢不用記，哪裡不對？'}),
 seg('對，借的要還。',{plans:[{name:'重新來',secs:['收入','支出']}],pick:1,qt:'why',ask:'為什麼要把負債分開記？'}),
 seg('好，換一條。',{plans:[{name:'新路線',secs:['收入','支出']}],pick:1,qt:'if',ask:'如果沒有收入會怎樣？'})];let i=0;
a.st.claude=async(b,k)=>{const u=b.messages.map(m=>typeof m.content==='string'?m.content:m.content.map(x=>x.text||'').join('')).join('\n'),e=b.messages[b.messages.length-1];if(/只輸出一個 JSON 物件：\{"list"/.test(u))return JSON.stringify(ST);if(k!=='sbdraw')return null;R.push({u,e:e.role==='system'?String(e.content):''});return Q[Math.min(i++,Q.length-1)];};
await a.L().evaluate(()=>document.querySelector('#vbtn').click());await sleep(2000);const ol=()=>a.L().evaluate(()=>{const o=window.__mixOutline();return {n:o.name,s:o.secs,c:o.cur};});
const U=[];for(const t of ['我想學會計','第一條','因為它買來以後可以一直拿來用，所以還是店裡的東西','因為借來的還是要還給人家','我想換一條路線']){await a.L().evaluate(()=>{window.__v15.subj='會計學';});const n=R.length,t0=Date.now();a.say(t,true);while(R.length===n&&Date.now()-t0<9000)await sleep(80);await sleep(4800);U.push(R[n]||{u:'',e:''});console.log('--',t,JSON.stringify(await ol()));if(U.length===3)ok('答對道理就換節，不必走完小步',(await ol()).c===1);if(U.length===4){const o=await ol();ok('老師自己重排不收',o.n==='從零開始'&&o.c===1,JSON.stringify(o));}}
ok('會計答道理少想',/Go on instinct/.test(U[2].e)&&/Go on instinct/.test(U[3].e),U[2].e.slice(0,80));ok('「哪裡不對」剛用過就不列',!/從這幾種挑：[^\n]*找哪裡不對/.test(U[3].u)&&/從這幾種挑：/.test(U[3].u),U[3].u.slice(-500));
ok('略過的有提醒',/前面略過沒細講的：資產的細節/.test(U[3].u));ok('學生說要換就換',(await ol()).n==='新路線',JSON.stringify(await ol()));
const W=await a.L().evaluate(()=>[[500,900],[700,300],[1050,1200],[100,300]].map(x=>window.__mixPre.wait('它會改變',x[0],x[1])));ok('字還沒追上就等、追上照舊送',W[0]>0&&!W[1]&&!W[2]&&W[3]>0,W);
/* 改錯字後沿用：先送半確認的字，背景把前一句改回來，再確認 */
await a.L().evaluate(()=>{window.__mixPre.start('學生剛說：「因為要還」。','學生：我想學快記\n老師：好。\n學生：因為要還');});
const n=R.length;ok('提早想送出',await (async()=>{for(let j=0;j<20;j++){if(R.length>=n&&await a.L().evaluate(()=>/字停住了/.test(window.__triLog.lines.slice(-6).join())))return true;await sleep(80);}})());
const L=await a.L().evaluate(()=>window.__triLog.lines.filter(x=>/出錯|看不懂|階梯|大綱/.test(x)).join('\n'));console.log(L);ok('沒有出錯',!/出錯|沒排成|階梯：/.test(L));ok('頁面沒有錯',!a.errs.length,a.errs.join(';').slice(0,300));await a.close();console.log(bad?'沒過 '+bad:'全部通過');process.exit(bad?1:0);})()
