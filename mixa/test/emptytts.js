/* 老師自動接著教時不送空白念稿（假 AI；沒有字的念稿會像真的千問一樣回失敗）。node emptytts.js */
const {open,sleep}=require('../../app/test/h');(async()=>{const a=await open({quiet:1,ls:{mic_sv:'0',...(process.env.SAVE?{mixa_save:'1'}:{})}});let n=0,bad=0;const ok=(t,v,x)=>{if(!v)bad++;console.log(v?'過':'錯',t,v?'':x??'');};
a.st.claude=async(b,k)=>{if(k!=='sbdraw')return null;n++;const j={title:'第'+n+'段',frames:[0,1].map(i=>({say:'這是第'+n+'段的第'+(i+1)+'句話。',show:{a:{kind:'card',term:'甲'+n+i,def:'乙'}}}))};if(n>=3)j.ask='第三段的問題是什麼？';return JSON.stringify(j);};
await a.L().evaluate(()=>document.querySelector('#vbtn').click());await sleep(2000);a.say('教我稀少性是什麼意思',true);
const t0=Date.now();while(!a.tts.join('').includes('問題是什麼')&&Date.now()-t0<35000)await sleep(150);await sleep(2500);
const L=await a.L().evaluate(()=>window.__triLog.lines.join('\n')),said=a.tts.join('');
ok('自動接了三段',n===3,n);ok('沒有送空白念稿',!a.st.emptyTts,a.st.emptyTts);ok('沒有念稿失敗',!/千問失敗|千問念稿/.test(L),(L.match(/.*千問失敗.*/g)||[]).slice(0,2).join());
ok('每一句都有念',['第一段的第一句','第一段的第二句','第二段的第一句','第二段的第二句','第三段的第一句','第三段的第二句'].every(x=>said.includes(x)),said);
const F=await a.L().evaluate(()=>window.__triLog.lines.filter(x=>/換格|第 \d+ 格/.test(x)).slice(-12));if(process.env.V)console.log(F.join('\n'),'\n',L.slice(-3500));
ok('頁面沒有錯',!a.errs.length,a.errs.join(';').slice(0,300));await a.close();console.log(bad?'沒過 '+bad:'全部通過');process.exit(bad?1:0);})();
