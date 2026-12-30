/* 念稿連線：共用同一條、接得慢也接得上、真的接不上會停下來說清楚，沒念出來的不算講過（12/30 真課 40 秒沒聲音）。node voice-net.js [共用|很慢|接不上] */
const {open,sleep}=require('../../app/test/h');const W=process.argv.slice(2);let bad=0;const ok=(t,v,x)=>{if(!v)bad++;console.log(v?'過':'錯',t,v?'':String(x??'').slice(0,900));};
const N='一二三四五六';
async function go(name,ls,f){if(W.length&&!W.includes(name))return;const a=await open({quiet:1,ls:Object.assign({mic_sv:'0',mixa_save:'1',nt_dev_mix:'0'},ls)});let n=0;a.req=[];
  a.st.claude=async(b,k)=>{if(k!=='sbdraw')return null;n++;a.req.push(JSON.stringify(b.messages));const j={title:'第'+N[n-1]+'段',frames:[0,1,2].map(i=>({say:'這是第'+N[n-1]+'段的第'+N[i]+'句話。',show:{a:{kind:'card',term:'甲'+n+i,def:'乙'}}}))};if(n>=(a.last||3))j.ask='這裡的問題是什麼？';return JSON.stringify(j);};
  await a.L().evaluate(()=>{window.__h=[];const f=window.__triHint;window.__triHint=(t,m)=>{if(t)window.__h.push(t);return f(t,m);};document.querySelector('#vbtn').click();});await sleep(2000);
  a.log=()=>a.L().evaluate(()=>window.__triLog.lines.join('\n'));a.hint=()=>a.L().evaluate(()=>window.__h.join('｜'));a.until=async(g,ms)=>{const t=Date.now();while(Date.now()-t<ms){if(await g())return true;await sleep(150);}return false;};
  a.n=()=>n;try{await f(a);}catch(e){ok(name+'：跑完',false,e.stack);}ok(name+'：頁面沒有錯',!a.errs.length,a.errs.join(';'));if(process.env.V)console.log(await a.log());await a.close();}
(async()=>{
  await go('共用',{},async a=>{const n0=a.st.wsN;a.say('教我稀少性是什麼意思',true);await a.until(()=>a.tts.join('').includes('問題是什麼'),40000);await sleep(1500);
    const s=a.tts.join('');ok('共用：三段九句都有念、沒有重複',[...'一二三'].every(x=>[...'一二三'].every(y=>s.split('第'+x+'段的第'+y+'句話').length===2)),s);ok('共用：九句最多用三條連線',a.st.wsN-n0<=3,a.st.wsN-n0);});
  await go('不能共用',{},async a=>{a.st.noReuse=1;a.say('教我稀少性是什麼意思',true);await a.until(()=>a.tts.join('').includes('問題是什麼'),40000);await sleep(1500);const s=a.tts.join(''),l=await a.log();ok('不能共用：照樣全部念完、沒有重複',[...'一二三'].every(x=>[...'一二三'].every(y=>s.split('第'+x+'段的第'+y+'句話').length===2)),s);ok('不能共用：等過就記住，最多白等三次',(l.match(/次接回去/g)||[]).length<=3&&/改成一段一條/.test(l),(l.match(/.*念稿\].*/g)||[]).join('\n'));});
  await go('很慢',{},async a=>{a.last=2;a.say('教我稀少性是什麼意思',true);await a.until(()=>a.tts.join('').includes('第一段的第一句'),20000);a.st.slowWs=6500;await a.dropTts();
    const r=await a.until(()=>a.tts.join('').includes('問題是什麼'),60000);const s=a.tts.join('');ok('很慢：接一條要 6.5 秒也接得上，後面都有念',r&&s.includes('第二段的第三句'),s+(await a.log()).slice(-1500));ok('很慢：有告訴他聲音斷了',/正在接回來/.test(await a.hint()),await a.hint());});
  await go('接不上',{qw_giveup:'6000'},async a=>{a.last=9;a.say('教我稀少性是什麼意思',true);await a.until(()=>a.tts.join('').includes('第一段的第一句'),20000);a.st.slowWs=600000;await a.dropTts();
    const r=await a.until(async()=>/停在這裡/.test(await a.hint()),60000);ok('接不上：停下來並說清楚',r,await a.hint()+(await a.log()).slice(-1500));const n=a.n();await sleep(6000);ok('接不上：不會自己往下演',a.n()===n,a.n()+' '+n);
    a.st.slowWs=0;a.last=n+1;const k=a.tts.length;a.say('繼續',true);const c=await a.until(()=>a.tts.slice(k).join('').length>5,30000);ok('接不上：說繼續就接得回來',c,(await a.log()).slice(-1500));
    const m=a.req[a.req.length-1]||'';const cov=(m.match(/這堂課已經講過[\s\S]*?上一段最後/)||[''])[0];ok('接不上：沒念出來的那段不算講過',!!m&&!/第二段的第三句/.test(cov),cov);});
  console.log(bad?'沒過 '+bad:'全部通過');process.exit(bad?1:0);})();
