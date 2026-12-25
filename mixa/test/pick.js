/* 挑圖檢查：學生的話 → 附上的圖裡有沒有合用的。node pick.js A|B；不用 AI */
const {chromium}=require('playwright'),fs=require('fs');const set=process.argv[2]||'A';
const Q=fs.readFileSync(__dirname+'/pick-'+set+'.txt','utf8').split('\n').filter(x=>x.trim()).map(l=>l.split('|'));
(async()=>{const b=await chromium.launch(),p=await b.newPage();await p.goto('file://'+require('path').resolve(__dirname,'../../mixa.html'));await p.waitForFunction(()=>window.__mixKinds,{timeout:20000});let ok=0,top=0,ms=0;const bad=[];
for(const [subj,q,exp] of Q){const [r,t]=await p.evaluate(([q,s])=>{const t=performance.now(),r=__mixKinds(q,s,1);return [r,performance.now()-t];},[q,subj]);ms=Math.max(ms,t);const E=exp.trim().split(',');const hit=E.some(e=>r.some(x=>x.split('/').includes(e)));if(hit)ok++;else bad.push(q+' → 要 '+exp+'；挑到 '+(r.join('、')||'無'));}
console.log(`${set}：${ok}/${Q.length} 有附到合用的圖，最慢 ${ms.toFixed(1)} 毫秒`);console.log(bad.join('\n'));await b.close();})()
