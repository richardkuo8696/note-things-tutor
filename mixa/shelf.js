/* 教案庫：找重點、排一堂課、挑角度。純函式，不碰 DOM、不叫 AI；內容在 mixa/shelf/，用到哪一份才抓哪一份。
   S = window.__mixShelf({index, get(id)→Promise<重點>, rnd})
   find(他說的話, {subj, lv, max=5}) → [{id,name,subj,lv,score,exact}]   找最接近的幾個；lv 是他的學習階段（國小、國中、學測、大學、研究所），沒給就聽話裡有沒有「國二」「會考」「微積分」這類字
   plan(ids, {known:[id]}) → [id…]                                 補上一層還不會的先備；先修順序固定，其他隨機
   pick(id, {heard:[角度id], life, stuck}) → 角度id                  沒聽過的先抽；都聽過了抽最久以前的
   lesson(id, {heard, life, stuck, asked:[題目]}) → Promise<{unit,angle,sheet:{facts,beats},terms,life,fresh}>   sheet 可以直接給 mixer 的 put；fresh=false 表示角度都聽過了，要新角度就請 Sonnet 現寫
   quiz(id, {asked, miss}) → Promise<{ask,qt,pt,key,trap,miss,fig?}> 只要一題（答錯、想再練、小測驗）
   const S = await window.__mixShelf.web('mixa/shelf/', {fetch, rnd})   從網路讀：索引項目有 k 就到那一包裡拿，沒有就讀單檔；搬到 R2 或換打包方式只要換網址和索引
   brief(候選) → 給 AI 的短清單（最多 5 行，不管庫有多大） */
/* 會換數字的題目：{ask,key,trap,fig, var:{a:[可用的數]}, let:{p:'a+1'}, ok:'a!=b'}，字裡的 {p} 換成算出來的數。算式自己讀，不用 eval */
(function(root){'use strict';
const FN={sqrt:Math.sqrt,sin:Math.sin,cos:Math.cos,tan:Math.tan,sind:x=>Math.sin(x*Math.PI/180),cosd:x=>Math.cos(x*Math.PI/180),tand:x=>Math.tan(x*Math.PI/180),asind:x=>Math.asin(x)*180/Math.PI,acosd:x=>Math.acos(x)*180/Math.PI,atand:x=>Math.atan(x)*180/Math.PI,log:Math.log10,ln:Math.log,exp:Math.exp,abs:Math.abs,floor:Math.floor,ceil:Math.ceil,min:Math.min,max:Math.max,round:(x,n)=>{const k=Math.pow(10,n||0);return Math.round((x+Number.EPSILON)*k)/k;},mod:(a,b)=>((a%b)+b)%b,gcd:function g(a,b){return b?g(b,a%b):Math.abs(a);},fact:n=>n<2?1:n*FN.fact(n-1),C:(n,k)=>FN.round(FN.fact(n)/FN.fact(k)/FN.fact(n-k)),int:x=>Math.abs(x-Math.round(x))<1e-9?1:0};
const OP=[['||'],['&&'],['==','!=','<=','>=','<','>'],['+','-'],['*','/']];
function calc(src,v){const T=String(src).match(/\d+\.?\d*(?:e-?\d+)?|[A-Za-z_]\w*|\|\||&&|[=!<>]=|[-+*/^(),<>]/g)||[];if(T.join('')!==String(src).replace(/\s/g,''))throw new Error('算式看不懂：'+src);let i=0;
const F={'||':(a,b)=>a||b?1:0,'&&':(a,b)=>a&&b?1:0,'==':(a,b)=>Math.abs(a-b)<1e-9?1:0,'!=':(a,b)=>Math.abs(a-b)<1e-9?0:1,'<=':(a,b)=>a<=b+1e-9?1:0,'>=':(a,b)=>a>=b-1e-9?1:0,'<':(a,b)=>a<b?1:0,'>':(a,b)=>a>b?1:0,'+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'/':(a,b)=>a/b};
const lv=k=>{if(k===OP.length)return un();let a=lv(k+1);while(OP[k].includes(T[i])){const o=T[i++];a=F[o](a,lv(k+1));}return a;},un=()=>T[i]==='-'?(i++,-un()):pw(),pw=()=>{const a=at();return T[i]==='^'?(i++,Math.pow(a,un())):a;};
const at=()=>{const t=T[i++];if(t==='('){const a=lv(0);if(T[i++]!==')')throw new Error('少右括號：'+src);return a;}if(/^\d/.test(t))return +t;if(T[i]==='('&&FN.hasOwnProperty(t)){i++;const A=[];while(T[i]!==')'){if(i>=T.length)throw new Error('少右括號：'+src);A.push(lv(0));if(T[i]===',')i++;}i++;return FN[t](...A);}if(t==='pi')return Math.PI;if(v.hasOwnProperty(t))return v[t];throw new Error('不認得 '+t+'：'+src);};
const r=lv(0);if(i<T.length)throw new Error('算式沒讀完：'+src);return r;}
const show=x=>typeof x==='number'?String(FN.round(x,4)).replace('-','−'):x;
function deep(o,v){if(typeof o==='string'){const m=/^\{(\w+)\}$/.exec(o);if(m&&v.hasOwnProperty(m[1])&&v.__fig)return v[m[1]];return o.replace(/\{(\w+)\}/g,(a,k)=>v.hasOwnProperty(k)&&k!=='__fig'?(v.__fig?String(v[k]):show(v[k])):a);}if(Array.isArray(o))return o.map(x=>deep(x,v));if(o&&typeof o==='object')return Object.fromEntries(Object.entries(o).map(([k,x])=>[k,deep(x,v)]));return o;}
/* 一題的所有數字組合 */
function combos(q){if(!q.var)return [{}];let L=[{}];for(const k in q.var)L=L.flatMap(o=>q.var[k].map(x=>Object.assign({},o,{[k]:x})));for(const o of L)for(const k in q.let||{})o[k]=calc(q.let[k],o);return L.filter(o=>!q.ok||calc(q.ok,o));}
const fill=(q,v)=>{const t=deep({ask:q.ask,key:q.key,trap:q.trap},v),r=Object.assign({qt:q.qt,pt:q.pt,miss:q.miss||''},t);if(q.fig)r.fig=deep(q.fig,Object.assign({__fig:1},v));return r;};
root.__mixShelf=function(o){const I=o.index||[],by=new Map(I.map(u=>[u.i,u])),rnd=o.rnd||Math.random,C=new Map(),any=L=>L[Math.floor(rnd()*L.length)];
const nm=x=>String(x||'').toLowerCase().replace(/[\s，。！？、,.!?「」〈〉《》（）()]/g,'');
const bi=s=>{const r=new Set();for(let i=0;i<s.length-1;i++)r.add(s.slice(i,i+2));return r;};
const lvOf=t=>/國小|小學|小[一二三四五六]|[一二三四五六]年級/.test(t)?'國小':/國中|會考|國[一二三]|[七八九]年級/.test(t)?'國中':/高中|高職|學測|分科|高[一二三]/.test(t)?'學測':/研究所|考研/.test(t)?'研究所':/大學|大[一二三四]|轉學考/.test(t)?'大學':'';
function find(text,q){q=q||{};const LV=lvOf(String(text))||q.lv||'';const t=nm(text),B=bi(t),R=[];if(!t)return R;for(const u of I){let s=0,ex=false;const m=t.match(new RegExp(nm2(u.r),'gi'));if(m){const k=Math.max(...m.map(x=>x.length));if(k){s+=10+k*2;ex=true;}}
const n=nm(u.n);if(t.includes(n)){s+=10+n.length*2;ex=true;}for(const g of u.g||[]){const k=nm(g);if(k.length>1&&t.includes(k))s+=4+k.length;}let c=0;for(const x of bi(n))if(B.has(x))c++;s+=c;
if(s>=3){if(q.subj&&u.s===q.subj)s+=6;if(t.includes(nm(u.s)))s+=6;if(LV)s+=(u.l||[]).includes(LV)?12:(u.l||[]).includes('國小')!==(LV==='國小')?-6:0;R.push({id:u.i,name:u.n,subj:u.s,lv:(u.l||[]).join('、'),score:s,exact:ex});}}
return R.sort((a,b)=>b.score-a.score||(a.id<b.id?-1:1)).slice(0,q.max||5);}
const nm2=r=>{const q=String(r).replace(/ [?*]/g,'').replace(/\s/g,'');try{new RegExp(q);return q||'(?!)';}catch(e){return'(?!)';}}/* 一份的 re 寫壞，只有那一份找不到，不可以讓全部都找不到 */;
function plan(ids,q){const known=new Set((q||{}).known||[]),want=new Set(ids.filter(i=>by.has(i)));for(const i of [...want])for(const d of by.get(i).d)if(by.has(d)&&!known.has(d))want.add(d);
const L=[...want],out=[],done=new Set();while(out.length<L.length){const left=L.filter(i=>!done.has(i)),can=left.filter(i=>by.get(i).d.every(d=>!want.has(d)||done.has(d))),x=any(can.length?can:left);out.push(x);done.add(x);}return out;}
function pick(id,q){q=q||{};const u=by.get(id);if(!u)return null;const h=q.heard||[],A=u.a;let L=A.filter(a=>!h.includes(a[0]));if(!L.length)return [...A].sort((x,y)=>h.lastIndexOf(x[0])-h.lastIndexOf(y[0]))[0][0];
if(q.stuck){const B=bi(nm(q.stuck)),sc=a=>Math.max(0,...a[2].map(f=>[...bi(nm(f))].filter(x=>B.has(x)).length)),mx=Math.max(...L.map(sc));if(mx>1)L=L.filter(a=>sc(a)===mx);}
if(q.life){const same=L.filter(a=>a[1]&&a[1]===q.life);if(same.length)L=same;}return any(L)[0];}
const load=id=>{if(!C.has(id)){const p=Promise.resolve(o.get(id));C.set(id,p);p.catch(()=>C.delete(id));if(C.size>12)C.delete(C.keys().next().value);}return C.get(id);};
/* 出一題：沒出過的題型先抽，都出過就換數字；miss＝他剛剛的誤會，有對應的題就先出那種。asked 放出過的題目（整句） */
function ask1(u,g,q){const A=q.asked||[],e=g?g.beats[g.beats.length-1]:{},P=(e.ask?[{ask:e.ask,qt:e.qt,pt:e.pt,key:e.key,trap:e.trap,miss:e.miss,own:1}]:[]).concat(u.quiz||[]);if(!P.length)return null;
/* 上課那題先用這個角度自己的題目（題庫是各角度共用的，會考到這個角度沒教的情況，例如負的倍數）；出過了才從題庫換 */
if(P[0].own&&!q.miss&&!combos(P[0]).some(v=>A.includes(fill(P[0],v).ask))){const F=combos(P[0]).map(v=>fill(P[0],v));if(F.length)return any(F);}
const used=p=>{const R=new RegExp('^'+p.ask.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\\\{\w+\\\}/g,'.+?')+'$');return A.filter(x=>R.test(x)).length;};
let L=P.map(p=>{const F=combos(p).map(v=>fill(p,v));return {p,F,N:F.filter(x=>!A.includes(x.ask)),n:used(p)};});const M=q.miss?L.filter(x=>x.p.miss===q.miss&&x.N.length):[],nw=M.length?M:L.filter(x=>x.N.length);if(nw.length)L=nw;const mn=Math.min(...L.map(x=>x.n)),x=any(L.filter(x=>x.n===mn));return any(x.N.length?x.N:x.F);}
async function lesson(id,q){q=q||{};const a=pick(id,q);if(!a)return null;const u=await load(id),g=u.angles.find(x=>x.id===a),beats=JSON.parse(JSON.stringify(g.beats)),e=beats[beats.length-1];
const x=ask1(u,g,q);if(x)Object.assign(e,x);
return {unit:u,angle:a,by:g.by,life:g.life||'',sheet:{facts:(g.facts||[]).concat(u.facts||[]).slice(0,8),beats},terms:(u.terms||[]).slice(0,12),pron:u.pron||null,fresh:!(q.heard||[]).includes(a)};}
const brief=L=>L.slice(0,5).map(x=>x.id+'｜'+(x.lv||'')+x.subj+'｜'+x.name).join('\n');
const quiz=async(id,q)=>ask1(await load(id),null,q||{});
return {find,plan,pick,load,lesson,quiz,brief,size:I.length};};
root.__mixShelf.web=async(base,o)=>{o=o||{};const f=o.fetch||((u)=>root.fetch(u)),J=async p=>{const r=await f(base+p);if(!r.ok)throw new Error('讀不到教案 '+p+' '+r.status);return r.json();},index=await J('index.json'),by=new Map(index.map(u=>[u.i,u.k])),P=new Map();
const pack=k=>{if(!P.has(k)){const p=J(k);P.set(k,p);p.catch(()=>P.delete(k));if(P.size>4)P.delete(P.keys().next().value);}return P.get(k);};
return root.__mixShelf({index,rnd:o.rnd,get:async id=>{const k=by.get(id);if(!k)return J(id+'.json');const u=(await pack(k)).find(x=>x.id===id);if(!u)throw new Error('包裡沒有 '+id);return u;}});};
root.__mixShelf._t={calc,combos,fill};
if(typeof module!=='undefined')module.exports=root.__mixShelf;
})(typeof window!=='undefined'?window:globalThis);
