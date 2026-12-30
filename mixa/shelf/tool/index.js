/* 掃過所有教案 → index.json（給程式搜尋用，不送給 AI）＋ PROGRESS.md（清單上哪些寫完、哪些還缺） */
const fs=require('fs'),path=require('path'),D=path.resolve(__dirname,'..'),I=[],have=new Set(),G=new Set(require('child_process').execSync('git ls-files -z .',{cwd:D}).toString().split('\0'));   /* 只收已經交出來的，別人寫到一半的不算 */
for(const s of fs.readdirSync(D)){const p=path.join(D,s);if(['catalog','tool'].includes(s)||!fs.statSync(p).isDirectory())continue;
for(const f of fs.readdirSync(p).filter(f=>f.endsWith('.json')&&G.has(s+'/'+f))){let u;try{u=JSON.parse(fs.readFileSync(path.join(p,f),'utf8'));}catch(e){console.error('讀不懂',s+'/'+f,e.message);process.exit(1);}
if(u.id!==s+'/'+f.slice(0,-5)){console.error('id 和檔名不同',s+'/'+f,u.id);process.exit(1);}try{new RegExp(u.re);}catch(e){console.error('re 寫錯',u.id);process.exit(1);}
have.add(u.id);I.push({i:u.id,s:u.subj,l:u.lv||[],n:u.name,r:u.re,g:u.gives,d:u.need||[],a:u.angles.map(a=>[a.id,a.life||'',a.fit||[]])});}}
I.sort((a,b)=>a.i<b.i?-1:1);fs.writeFileSync(D+'/index.json',JSON.stringify(I));
let md='# 教案庫進度（程式自動產生）\n',all=0,ok=0;const ids=new Set();
for(const f of fs.readdirSync(D+'/catalog').filter(f=>f.endsWith('.txt')).sort()){md+='\n## '+f+'\n';let cur=null;const S=[];for(const l of fs.readFileSync(D+'/catalog/'+f,'utf8').split('\n')){if(!l.trim()||l[0]==='#')continue;if(l[0]==='@'){const m=l.slice(1).split(' ');cur={k:m[0],n:m.slice(1).join(' '),y:0,no:[]};S.push(cur);continue;}const id=cur.k+'/'+l.split(' ')[0];ids.add(id);all++;if(have.has(id)){cur.y++;ok++;}else cur.no.push(l);}
for(const c of S)md+=`- ${c.n}（${c.k}）：${c.y}/${c.y+c.no.length}`+(c.no.length?`，還缺：${c.no.map(x=>x.split(' ').slice(1).join(' ')).join('、')}`:' 全部寫完')+'\n';}
md+=`\n合計 ${ok}/${all} 個重點，${I.reduce((n,u)=>n+u.a.length,0)} 種切入角度。\n`;fs.writeFileSync(D+'/PROGRESS.md',md);
const nm={};for(const u of I){const k=u.i.split('/')[0]+u.n;if(nm[k])console.log('同一科名字重複：',nm[k],u.i);nm[k]=u.i;}
const lost=I.flatMap(u=>u.d.filter(d=>!ids.has(d)&&!have.has(d)).map(d=>u.i+'→'+d));if(lost.length)console.log('need 指到不存在的重點：',lost.join('、'));
console.log(`${ok}/${all} 個重點，${I.reduce((n,u)=>n+u.a.length,0)} 種角度`);
