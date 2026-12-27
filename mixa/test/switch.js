/* 照大綱上到一半，他真的說要換（Richard 12/27 課堂原句）→ 要換得掉；只是在回答問題時老師自己重排 → 不收（假 AI）。node switch.js [0|1|2] */
const {open,sleep}=require('../../app/test/h');const C=[
 {n:'抱怨還在講舊的',t:'等一下，我們已經價格管制上限與下限，你怎麼還在那個需求法則。',x:{plans:[{name:'價格管制',secs:['價格上限','價格下限']}],pick:1},ok:o=>o.name==='價格管制'},
 {n:'換到別的科目',t:'現在開始學習那個電路學的部分，請你教我那個二階暫態的部分，也就是二階的充放電 RLC 電路。',sj:'電路學',x:{no_plan:true},ok:o=>!o.secs||o.name!=='從零開始'},
 {n:'在回答問題',t:'因為東西變貴了大家就少買',x:{plans:[{name:'重來',secs:['收入','支出']}],pick:1},ok:o=>o.name==='從零開始'}];
const one=async c=>{const a=await open({quiet:1,ls:{mic_sv:'0'}});let i=0,sj='經濟學';const seg=(say,x)=>JSON.stringify(Object.assign({title:'課',frames:[{say,show:{a:{kind:'card',term:'甲',def:say}}}]},x));
 const Q=[seg('先選。',{ask:'走哪一條？',plans:[{name:'從零開始',secs:['需求法則','供給法則','市場均衡']},{name:'總覽',secs:['需求','供給']}]}),seg('價格高買得少。',{pick:1,qt:'why',ask:'為什麼變貴就少買？'}),seg('好。',c.x),seg('接著看。',{ask:'那為什麼？'})];
 a.st.claude=async(b,k)=>{if(k==='h-topic')return JSON.stringify({subject:sj,title:'一',fixed:''});const u=JSON.stringify(b.messages);if(k!=='sbdraw'||/只輸出一個 JSON 物件/.test(u))return null;return Q[Math.min(i++,3)];};
 await a.L().evaluate(()=>document.querySelector('#vbtn').click());await sleep(2000);for(const t of ['我想學經濟學','第一條']){a.say(t,true);await sleep(6500);}if(c.sj)sj=c.sj;a.say(c.t,true);await sleep(7000);
 const o=await a.L().evaluate(()=>Object.assign(window.__mixOutline(),{subj:window.__v15.subj})),v=c.ok(o)&&!a.errs.length;console.log(v?'過':'錯',c.n,v?'':JSON.stringify(o)+a.errs.join());await a.close();return v;};
(async()=>{const ids=process.argv.slice(2).map(Number),R=await Promise.all(C.filter((c,i)=>!ids.length||ids.includes(i)).map(one)),bad=R.filter(x=>!x).length;console.log(bad?'沒過 '+bad:'全部通過');process.exit(bad?1:0);})();
