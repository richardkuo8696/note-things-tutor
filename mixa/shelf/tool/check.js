/* node mixa/shelf/tool/check.js 輸出資料夾 科目/重點…  → 用上課真的會跑的 mixer 核對每個角度，並寫出每段的出圖稿 */
const fs=require('fs'),path=require('path'),R=path.resolve(__dirname,'../../..'),L=require(R+'/mixa/mixer.js'),l=L._t,mk=typeof L==='function'?L:L.default||L.__mixLib||global.__mixLib;
const mv=fs.readFileSync(R+'/mixa/mix-voice.js','utf8'),cut=(a,b)=>mv.slice(mv.indexOf(a),mv.indexOf(b)),svFix=new Function('log',cut('  const svObj=','  const SVC=')+cut('  function svAxes','  function svFull')+';return p=>cplxFix(svAxes(p));')(()=>{});
(async()=>{const out=process.argv[2];fs.mkdirSync(out,{recursive:true});let bad=0;
for(const id of process.argv.slice(3)){const u=JSON.parse(fs.readFileSync(R+'/mixa/shelf/'+id+'.json','utf8'));
for(const k of ['id','subj','name','re','gives','need','facts','angles','words','quiz'])if(!u[k]){console.log(id,'缺',k);bad++;}
{const X=require(R+'/mixa/shelf.js')._t,say=x=>{console.log(id,x);bad++;};if((u.quiz||[]).length<5)say('題庫少於 5 題');if(u.angles.length<2)say('角度少於 2 個');const seen=new Set();for(const [i,q] of (u.quiz||[]).entries()){for(const k of ['ask','qt','pt','key','trap','miss'])if(!q[k]||!q[k].length)say('第'+(i+1)+'題缺 '+k);if(seen.has(q.ask))say('題目重複');seen.add(q.ask);
try{const V=X.combos(q),F=V.map(v=>X.fill(q,v));if(q.var&&V.length<6)say('第'+(i+1)+'題只有 '+V.length+' 組數字，至少 6 組');if(q.var&&new Set(F.map(x=>x.ask)).size<V.length)say('第'+(i+1)+'題有些數字沒出現在題目裡');for(const v of V)for(const k in v)if(!isFinite(v[k])){say('第'+(i+1)+'題 '+k+' 算不出來 '+JSON.stringify(v));break;}if(F.some(x=>/\{\w+\}/.test(x.ask+x.key.join('')+x.trap)))say('第'+(i+1)+'題有 {代號} 沒換掉');
if(process.env.SHOW||q.var)console.log('  題'+(i+1),V.length+' 組 例：'+F[Math.floor(F.length/2)].ask+' → '+F[Math.floor(F.length/2)].key.join('；'));}catch(e){say('第'+(i+1)+'題 '+e.message);}}}
for(const a of u.angles){const text=JSON.stringify({facts:u.facts.concat(a.facts||[]).slice(0,8),beats:a.beats}),lg=[];
const M=mk({call:async()=>({text}),log:(a,b)=>lg.push(b),figErr:async()=>'',figText:async()=>'',now:Date.now,same:()=>false});const st={secs:[u.name],sec:0,sj:u.subj,epoch:0};
await M.notes(st,{outline:[u.name],sec:0,name:u.name,turns:[]},{system:[]});const s=M.sheet(st),n=a.beats.length,ch=a.beats.flatMap(b=>b.core).join('').length,odd=lg.filter(x=>!/備好|只記錄/.test(x)),note=lg.filter(x=>/只記錄/.test(x));
if(!s||s.beats.length!==n||odd.length)bad++;console.log(id,a.id,(s?s.beats.length:0)+'/'+n+' 段',ch+' 字',odd.concat(note).join("｜").slice(0,700));if(!s)continue;
a.beats.forEach((b,j)=>{if(b.move&&b.move.length!==b.core.length){console.log('  第',j+1,'段 move 和 core 數目不同');bad++;}});
let last={};s.beats.forEach((b,j)=>{const cur=Object.assign({},b.fig),F=b.core.map((c,q)=>{const sh={};if(!q)Object.assign(sh,cur);for(const [i,d] of Object.entries((b.move||[])[q]||{})){const o=cur[i]||last[i];cur[i]=o?l.fullFrames([{show:{[i]:o}},{show:{[i]:d}}])[1].show[i]:d;sh[i]=cur[i];}return Object.assign({say:c},Object.keys(sh).length?{show:sh}:{});});last=cur;
F.forEach(f=>{if(f.show)for(const i in f.show)f.show[i]=svFix(f.show[i]);});const FO=`${out}/${id.replace('/','-')}-${a.id}-${j+1}.json`,TX=JSON.stringify({title:b.goal,frames:F});if(!fs.existsSync(FO)||fs.readFileSync(FO,"utf8")!==TX)fs.writeFileSync(FO,TX);});}}
console.log(bad?'有 '+bad+' 個問題':'都過了');process.exit(bad?1:0);})();
