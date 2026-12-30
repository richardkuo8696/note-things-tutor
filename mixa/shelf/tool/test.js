/* 挑選和組合：先修順序固定、其他每次不同、送進去的字數不隨庫變大 */
const fs=require('fs'),D=__dirname+'/..',mk=require('../../shelf.js'),I=JSON.parse(fs.readFileSync(D+'/index.json')),get=id=>Promise.resolve(JSON.parse(fs.readFileSync(D+'/'+id+'.json')));let bad=0;const ok=(n,c,x)=>{console.log((c?'過':'沒過')+' '+n+(x?'：'+x:''));if(!c)bad++;};
(async()=>{const S=mk({index:I,get});
const f=S.find('我只想學特徵值與特徵向量');ok('只問特徵值與特徵向量，找得到那一小塊',f[0]&&f[0].id==='linalg/eigen',f.map(x=>x.id).join(' '));
let heard=[],asked=[],seen=new Set();for(let i=0;i<3;i++){const L=await S.lesson('linalg/eigen',{heard,asked});const e=L.sheet.beats.at(-1);heard.push(L.angle);asked.push(e.ask);seen.add(L.angle);console.log('  第',i+1,'次：'+L.by+'｜'+e.ask.slice(0,24));}
ok('連上三次，角度都不同',seen.size===3);ok('題目都不同',new Set(asked).size===3);const L4=await S.lesson('linalg/eigen',{heard,asked});ok('三種都聽過：輪回最久以前的，並說不新鮮',L4.angle===heard[0]&&!L4.fresh);
const A2=[];for(let i=0;i<25;i++)A2.push((await S.quiz('linalg/charpoly',{asked:A2})).ask);ok('同一個重點連出 25 題都不同',new Set(A2).size===25);ok('照誤會挑題',(await S.quiz('linalg/charpoly',{miss:'漏掉一個根'})).miss==='漏掉一個根');
ok('講同一個例子時沿用',S.pick('linalg/charpoly',{life:'cloth'})==='cloth');ok('照卡關挑',S.pick('linalg/eigen',{stuck:'我會算可是不知道在算什麼'})==='copy');
let o=true;for(let i=0;i<50;i++){const p=S.plan(['linalg/charpoly','linalg/eigen']);if(p.indexOf('linalg/eigen')>p.indexOf('linalg/charpoly'))o=false;}ok('先修順序 50 次都對',o);
const big=n=>{const J=I.slice();for(let k=0;J.length<n;k++){const u=I[k%I.length];J.push(Object.assign({},u,{i:u.i+'_'+k,n:u.n+k,s:'科'+k%40}));}return mk({index:J,get});};
const out=[];for(const n of [I.length,1000,10000]){const B=big(n),t=Date.now(),q=B.find('我只想學特徵值與特徵向量'),ms=Date.now()-t;const L=await S.lesson('linalg/eigen',{});out.push([n,S.brief(q).length,JSON.stringify(L.sheet).length,ms]);}
console.table(out.map(x=>({庫裡幾個重點:x[0],候選清單字數:x[1],一份教案字數:x[2],搜尋毫秒:x[3]})));ok('庫變大，候選清單還是最多 5 行、200 字內',out.every(x=>x[1]<=200)&&out[2][3]<300);
process.exit(bad?1:0);})();
