// 模擬慢平板（CPU 慢 4 倍）：每個動作後 1.8 秒內最長的影格間隔。node app/test/jank.js ['只量這些動作']；先不要同時跑別的測試，數字會變大
// 跟正式版比：git worktree 開正式版，APP_ROOT=那個資料夾 再跑一次。並排之後的上課動作要另外量：NOSPLIT=1
const {open,sleep}=require('./h.js');
(async()=>{const R=+process.env.RATE||4;const only=process.argv[2]&&new RegExp(process.argv[2]);const out=[];
const mk=async()=>{const a=await open({touch:true});const c=await a.ctx.newCDPSession(a.pg);await c.send('Emulation.setCPUThrottlingRate',{rate:R});await sleep(2500);return a};
const fr=(a,re)=>a.pg.frames().find(f=>re.test(f.url())&&!/engine/.test(f.url()));
const clk=(f,s)=>f.evaluate(s=>{const e=[...document.querySelectorAll('button,[role=button],[role=menuitem]')].filter(e=>e.checkVisibility({opacityProperty:true})&&e.getBoundingClientRect().width).find(e=>(e.ariaLabel||'')===s||e.textContent.trim()===s||(e.textContent.trim()+(e.ariaLabel||'')).startsWith(s));if(!e)return false;setTimeout(()=>e.click(),60);return true},s);
const meas=async(a,name,go)=>{if(only&&!only.test(name)){await go();await sleep(1800);return}
 const top=a.pg.mainFrame();await top.evaluate(()=>{window.__g={m:[],l:performance.now(),on:true,lt:0};const t=n=>{if(!__g.on)return;__g.m.push(n-__g.l);__g.l=n;requestAnimationFrame(t)};__g.l=performance.now();requestAnimationFrame(t);});
 const ok=await go();await sleep(1900);const g=await top.evaluate(()=>{__g.on=false;return __g.m});g.shift();const mx=Math.round(Math.max(...g)),bad=g.filter(x=>x>50).length,sum=Math.round(g.filter(x=>x>50).reduce((p,x)=>p+x-16,0));const L=(ok===false?'找不到 ':'')+name;out.push([mx,L]);console.log(String(mx).padStart(5),'ms 最長｜超過50ms',bad,'格｜卡住共',sum,'ms｜',L)};
let a=await mk();const T=a.pg.mainFrame(),L=()=>fr(a,/app-learn/),N=()=>fr(a,/app-notes/);
await meas(a,'靜止首頁',async()=>{});
await meas(a,'打開更多',()=>clk(L(),'更多'));await meas(a,'開設定',()=>clk(L(),'設定'));await a.pg.keyboard.press('Escape');await sleep(900);
await meas(a,'切到筆記（第一次）',()=>clk(T,'筆記'));await meas(a,'切回學習',()=>clk(T,'學習'));await meas(a,'切到筆記（第二次）',()=>clk(T,'筆記'));
await meas(a,'畫四筆',async()=>{for(let i=0;i<4;i++){await a.pg.mouse.move(200+i*60,300);await a.pg.mouse.down();for(let j=0;j<12;j++)await a.pg.mouse.move(200+i*60+j*4,300+30*Math.sin(j));await a.pg.mouse.up()}});
await meas(a,'筆設定',()=>clk(N(),'筆'));await a.pg.keyboard.press('Escape');await sleep(500);
await meas(a,'新增頁面',()=>clk(N(),'新增頁面'));await meas(a,'捲動',async()=>{await a.pg.mouse.move(600,400);for(let i=0;i<12;i++){await a.pg.mouse.wheel(0,i<6?160:-160);await sleep(40)}});
await meas(a,'叫出 AI 對話',()=>clk(N(),'顯示 AI 對話'));await clk(N(),'隱藏 AI 對話');await sleep(900);
await meas(a,'切到檔案（第一次）',()=>clk(T,'檔案'));await clk(N(),'略過');await sleep(900);await meas(a,'一鍵生成講義',()=>clk(N(),'一鍵生成講義'));await clk(N(),'關閉');await sleep(900);
await meas(a,'檔案回學習',()=>clk(T,'學習'));if(!process.env.NOSPLIT)await meas(a,'並排',()=>clk(T,'並排筆記'));if(!process.env.NOSPLIT)await meas(a,'取消並排',()=>clk(T,'並排筆記'));
await meas(a,'按麥克風',()=>L().evaluate(()=>{setTimeout(()=>document.querySelector('#vbtn').click(),60)}));await sleep(2500);
await meas(a,'說完等圖',async()=>{a.say('我想學導數')});await meas(a,'第一張圖出現',async()=>{await sleep(1500)});await meas(a,'講課中',async()=>{await sleep(4000)});
await meas(a,'講課中開更多',()=>clk(L(),'更多'));await meas(a,'關更多',()=>a.pg.mouse.click(400,300));
await meas(a,'換一張圖',async()=>{a.say('七公尺');await sleep(4000)});
await meas(a,'結束上課',()=>L().evaluate(()=>{setTimeout(()=>document.querySelector('#vbtn').click(),60)}));
console.log('最慢：',out.sort((x,y)=>y[0]-x[0]).slice(0,8).map(x=>x.join(' ')).join('；'),a.errs);await a.close();process.exit()})()
