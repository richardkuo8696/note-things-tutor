// 雲端硬碟授權過期後，哪些地方會開 Google 登入視窗（只有使用者按連接、備份、重新整理才可以）。node app/test/drive-popup.js
const {open,sleep}=require('./h.js');
(async()=>{const a=await open({wait:1500,ls:{mixa_gdrive:'1',mixa_gdrive_folder:'F1',mixa_gdrive_fname:'Note Things'}});let lists=0;
await a.ctx.route(/accounts\.google\.com\/gsi/,r=>r.fulfill({contentType:'text/javascript',body:"window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:q=>{(top.__pop=top.__pop||[]).push(q.prompt||'click');setTimeout(()=>o.callback({access_token:'t',expires_in:3600}),60)}}),revoke(){}}}}"}));
await a.ctx.route(/www\.googleapis\.com/,r=>{lists++;return r.fulfill({contentType:'application/json',body:'{"files":[]}'})});
await sleep(6000);const T=a.pg.mainFrame(),N=a.N(),pop=()=>T.evaluate(()=>(top.__pop||[]).length),out=[];const see=async(t,want)=>{const n=await pop();out.push([n===want?'對':'錯',t,n]);};
await see('打開 App 放著',0);await T.click('#bFolder');await sleep(1200);await see('打開檔案頁',0);
const ho=()=>N.evaluate(()=>{const b=document.querySelector('#nfHo')||document.querySelector('.lnStart [data-e=ho]');b.click()});await ho();await sleep(2500);await see('按一鍵生成講義',0);
const b=await N.$('[data-cfgo]');out.push(['有「連接」可以按',!!b]);await a.sh('/tmp/t/ho.png');if(b){await N.click('#hoMoreB');await sleep(900);await a.sh('/tmp/t/ho.png');await b.click();await sleep(1800);await see('在講義裡按連接',1);out.push(['連上後清單讀得到',lists>0,'鍵不見了',!(await N.$('[data-cfgo]'))]);}
await a.L().evaluate(()=>window.__mixCloud.list().catch(()=>{}));await see('權杖還在時讀清單',1);
console.log(out.map(x=>x.join(' ')).join('\n'),a.errs);process.exit(out.some(x=>x[0]==='錯')?1:0)})().catch(e=>{console.log(e);process.exit(1)});
