/* 省錢測試版：省著寫的圖補回來要跟完整寫的一模一樣（純程式，不開瀏覽器）。node save.js [真 AI 輸出.json …] */
const fs=require('fs'),src=fs.readFileSync(__dirname+'/../mix-voice.js','utf8');
const i=src.indexOf('const svObj='),j=src.indexOf('/* 只有圖、沒有 say 的一格：',i),logs=[];
const {svFull,svMerge,svAxes,cplxFix}=new Function('SAVE','log','logs','HKL',src.slice(i,j)+'\nreturn {svFull,svMerge,svAxes,cplxFix};')(()=>true,(a,b)=>logs.push(b),logs,null);
let bad=0;const S=x=>JSON.stringify(x),srt=x=>x&&typeof x==='object'?Array.isArray(x)?x.map(srt):Object.fromEntries(Object.keys(x).sort().map(k=>[k,srt(x[k])])):x,ok=(n,a,b)=>{const y=S(srt(a))===S(srt(b));if(!y)bad++;console.log(y?'過':'錯',n,y?'':'\n  得到 '+S(a)+'\n  應該 '+S(b));};
const a={},run=(f,A=a)=>svFull(f,A).show;
const g0={kind:'geo',cap:'圖',points:{O:[0,0],A:[3,0]},labels:{O:'0',A:'3'},segs:[['O','A']]};
run({say:'',show:{g:g0}});
ok('只加點和線',run({show:{g:{points:{P:[3,2]},labels:{P:'3+2i'},'+segs':[['A','P']]}}}).g,{kind:'geo',cap:'圖',points:{O:[0,0],A:[3,0],P:[3,2]},labels:{O:'0',A:'3',P:'3+2i'},segs:[['O','A'],['A','P']]});
ok('拿掉點、換整個陣列',run({show:{g:{points:{A:null},segs:[['O','P']]}}}).g,{kind:'geo',cap:'圖',points:{O:[0,0],P:[3,2]},labels:{O:'0',P:'3+2i'},segs:[['O','P']]});
ok('寫了 kind＝整張重畫',run({show:{g:{kind:'geo',points:{Z:[1,1]}}}}).g,{kind:'geo',points:{Z:[1,1]}});
ok('收掉再出現：不沿用舊的',run({hide:['g'],show:{g:{src:['x']}}}).g,{src:['x']});
{const b={};run({show:{c:{kind:'cells',cells:['1','2'],hl:{0:'hot'}},p:{kind:'plot',curves:[{id:'f',f:'x'}]}}},b);
 ok('亮格是換掉、不是疊加',run({show:{c:{hl:{1:'hot'}}}},b).c,{kind:'cells',cells:['1','2'],hl:{1:'hot'}});
 ok('同一條曲線用 + 也只會換掉',run({show:{p:{'+curves':[{id:'f',f:'x+1'},{id:'g',f:'2'}]}}},b).p,{kind:'plot',curves:[{id:'f',f:'x+1'},{id:'g',f:'2'}]});}
{const b={},f=run({show:{g:{kind:'geo',axes:{x:[-1,4],y:[-2,3],xl:'實軸',yl:'虛軸',ticks:true},points:{P:[3,2]},labels:{P:'3+2i'}}}},b).g;ok('座標軸刻度',[f.labels._x3,f.labels._y1,f.labels['_y-1'],f.labels._xb,f.segs.length,f.axes],['3','i','−i','實軸',2,undefined]);
 const g=run({show:{g:{segs:[['_o','P']]}}},b).g;ok('換掉線段，軸還在',g.segs.length,3);}
ok('−i 標在軸的端點',(p=>[p.points.D_v,p.labels.D,p.labels.D_v])(cplxFix({kind:'geo',points:{O:[0,0],D:[0,-2],E:[1,0]},labels:{O:'0',D:'-i',E:'1'}})),[[0,-1],'','-i']);
for(const [n,p] of [['圓半徑是 2 的不動',{points:{P:[2,0],Q:[0,2],R:[-2,0]},labels:{P:'1（右）',Q:'i（上）',R:'−1（左）'}}],['單位向量 i、j 不動',{points:{A:[1,0],B:[0,1],C:[0,4]},labels:{A:'i',B:'j',C:'i'}}],['普通座標圖不動',{points:{A:[2,0],B:[0,5]},labels:{A:'2',B:'3'}}]]){const q=Object.assign({kind:'geo'},p);ok(n,cplxFix(q),q);}
/* 真 AI 輸出：把每格改成最省的寫法，補回來要一字不差，順便算省多少字 */
const min=(b,p)=>{if(!b||b.kind!==p.kind)return p;const o={};for(const k of new Set([...Object.keys(b),...Object.keys(p)])){if(S(b[k])===S(p[k]))continue;if(!(k in p)){o[k]=null;continue;}
  if((k==='points'||k==='labels')&&b[k]&&!Array.isArray(p[k])){const d={};for(const n of new Set([...Object.keys(b[k]),...Object.keys(p[k])]))if(S(b[k][n])!==S(p[k][n]))d[n]=n in p[k]?p[k][n]:null;o[k]=d;}
  else if(Array.isArray(p[k])&&Array.isArray(b[k])&&b[k].length&&p[k].length>b[k].length&&b[k].every((x,i)=>S(x)===S(p[k][i])))o['+'+k]=p[k].slice(b[k].length);else o[k]=p[k];}return o;};
for(const f of process.argv.slice(2)){let A=0,B=0,n=0,df=0;JSON.parse(fs.readFileSync(f)).reqs.filter(r=>r.kind==='講課'&&typeof r.body==='string').forEach(r=>{let j;try{j=JSON.parse(r.body.slice(r.body.indexOf('{')));}catch(e){return;}if(!j.frames)return;const cur={},st={};j.frames.forEach(q=>{[].concat(q.hide||[]).forEach(id=>delete cur[id]);const sh={};Object.entries(q.show||{}).forEach(([id,p])=>{sh[id]=min(cur[id],p);cur[id]=p;});const out=svFull(Object.assign({},q,{show:sh}),st).show;if(q.show&&S(srt(out))!==S(srt(q.show))){const fx=Object.fromEntries(Object.entries(q.show).map(([k,v])=>[k,cplxFix(v)]));if(S(srt(out))!==S(srt(fx)))df++;}n++;A+=S(q.show||{}).length;B+=S(sh).length;});});if(df)bad++;console.log(df?'錯':'過',f.split('/').pop(),n,'格，補回來不同',df,'格；圖的字',A,'→',B,'省',Math.round((1-B/A)*100)+'%');}
if(logs.length)console.log([...new Set(logs)].join('\n'));console.log(bad?'沒過 '+bad:'全部通過');process.exit(bad?1:0);
