// 套索縮放：圈起來後拉四個角，等比例縮放、對角不動、粗細跟著變、復原一次就回來；中間照樣是移動。OUT=資料夾 會存截圖。node app/test/lassoscale.js
const {open,sleep}=require('./h');(async()=>{const O=process.env.OUT,a=await open({touch:true,dpr:+process.env.DPR||1,dark:!!process.env.DARK,ls:process.env.LS?JSON.parse(process.env.LS):{}}),m=a.pg.mouse;
await a.pg.mainFrame().evaluate(()=>document.querySelector('#seg button[data-m=N]').click());await sleep(3500);const N=a.N();
const tool=n=>N.evaluate(n=>__hnqUI.set(s=>({...s,tool:n,panel:null})),n);
let bad=0;const ok=(n,c,x)=>{c||bad++;console.log(c?'過':'不過',n,x??'')};
await N.evaluate(()=>{const e=__hnqEditor(),p=e.doc.pages[0],S=[];const mk=(id,f,b)=>{const pts=[];for(let k=0;k<40;k++)pts.push({...f(k/39),p:.3+k/90});S.push({id,pageId:p.id,kind:b==='highlighter'?'highlighter':'pen',createdAt:0,style:{width:b==='highlighter'?16:4,opacity:b==='highlighter'?.4:1,thinning:.6,smoothing:.55,streamline:.4,color:b==='highlighter'?'#ffd60a':'#1d1d1f',brush:b},points:pts})};
 mk('a',t=>({x:300+t*120,y:300+Math.sin(t*9)*30}),'fountain');mk('b',t=>({x:300+60*Math.cos(t*6.3)+60,y:360+25*Math.sin(t*6.3)}),'ballpoint');mk('c',t=>({x:300+t*120,y:400}),'highlighter');mk('dot',t=>({x:600+t*3,y:300+t*3}),'fountain');mk('far',t=>({x:300+t*300,y:700}),'fountain');
 e.doc.commit({kind:'strokes',removed:[],added:S});e.goToPage(0);e.cam={scale:1.1,x:640,y:0};e.cameraChanged()});await sleep(500);
const st=()=>N.evaluate(()=>{const e=__hnqEditor(),r=e.host.getBoundingClientRect(),c=e.cam,b=e.sel?.bounds;const f=document.querySelector('[role=toolbar][aria-label^="已選取"]')?.getBoundingClientRect();return{n:e.sel?.strokes.length||0,w:e.doc.pages[0].strokes.map(s=>[s.id,s.style.width]),b:b&&{x:b.x,y:b.y,w:b.w,h:b.h},s:b&&{x:r.left+b.x*c.scale+c.x,y:r.top+b.y*c.scale+c.y,w:b.w*c.scale,h:b.h*c.scale},mode:e.mode,tb:f&&[f.left,f.top,f.right,f.bottom].map(Math.round),W:[innerWidth,innerHeight],pg:e.r.slots[0],tot:e.doc.pages.reduce((q,p)=>q+p.strokes.length,0)}});
const fr=await a.pg.mainFrame().evaluate(()=>{const f=[...document.querySelectorAll('iframe')].find(f=>/app-notes/.test(f.src)).getBoundingClientRect();return[f.left,f.top]});
const drag=async(x0,y0,x1,y1,shot)=>{x0+=fr[0];x1+=fr[0];y0+=fr[1];y1+=fr[1];await m.move(x0,y0);await m.down();for(let i=1;i<=12;i++){await m.move(x0+(x1-x0)*i/12,y0+(y1-y0)*i/12);await sleep(12)}if(shot&&O)await a.pg.screenshot({path:O+'/'+shot+'.png'});await m.up();await sleep(250)};
const lasso=async(x0,y0,x1,y1)=>{const P=await N.evaluate(q=>{const e=__hnqEditor(),r=e.host.getBoundingClientRect(),c=e.cam,g=e.r.slots[0];return q.map(([x,y])=>[r.left+(x+g.x)*c.scale+c.x,r.top+(y+g.y)*c.scale+c.y])},[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]);await m.move(P[0][0]+fr[0],P[0][1]+fr[1]);await m.down();for(const p of P.slice(1))await m.move(p[0]+fr[0],p[1]+fr[1],{steps:6});await m.up();await sleep(500)};
const shot=n=>O&&a.pg.screenshot({path:O+'/'+n+'.png'}),near=(p,q,e=1.5)=>Math.abs(p-q)<=e;
await tool('lasso');await lasso(270,240,460,430);let A=await st();ok('圈到三筆',A.n===3);await shot('1-圈選');
await drag(A.s.x+A.s.w,A.s.y+A.s.h,A.s.x+A.s.w*1.6,A.s.y+A.s.h*1.6,'2-拉大中');let B=await st();
ok('右下角放大 1.6 倍',near(B.b.w,A.b.w*1.6)&&near(B.b.h,A.b.h*1.6)&&near(B.b.x,A.b.x,.5)&&near(B.b.y,A.b.y,.5),JSON.stringify([A.b,B.b]));ok('粗細一起變',near(B.w.find(x=>x[0]==='a')[1],6.4,.1)&&near(B.w.find(x=>x[0]==='far')[1],4,0));ok('筆數不變',B.tot===A.tot);await shot('3-放大後');
await drag(B.s.x,B.s.y,B.s.x+B.s.w*.5,B.s.y+B.s.h*.5);let C=await st();ok('左上角縮小一半、右下角不動',near(C.b.w,B.b.w/2)&&near(C.b.x+C.b.w,B.b.x+B.b.w,.5)&&near(C.b.y+C.b.h,B.b.y+B.b.h,.5));await shot('4-縮小後');
await drag(C.s.x+C.s.w/2,C.s.y+C.s.h/2,C.s.x+C.s.w/2+40,C.s.y+C.s.h/2+30);let D=await st();ok('拖中間還是移動',near(D.b.w,C.b.w,.01)&&near((D.s.x-C.s.x),40,1)&&near(D.s.y-C.s.y,30,1));
await drag(D.s.x+D.s.w,D.s.y+D.s.h,D.s.x+3000,D.s.y+3000);let E=await st();ok('最大不超出這一頁',E.b.x+E.b.w<=E.pg.x+E.pg.w+1&&E.b.y+E.b.h<=E.pg.y+E.pg.h+1&&E.b.w>D.b.w*1.5,JSON.stringify(E.b));ok('放到最大時操作列還看得到',E.tb&&E.tb[1]>=0&&E.tb[3]<=E.W[1]&&E.tb[0]>=0&&E.tb[2]<=E.W[0],JSON.stringify([E.tb,E.W]));await shot('5-最大');
await N.evaluate(()=>__hnqEditor().undo());await N.evaluate(()=>__hnqEditor().undo());await N.evaluate(()=>__hnqEditor().undo());await N.evaluate(()=>__hnqEditor().undo());await sleep(300);const F=await st();ok('復原四次回到原樣',F.w.every(x=>x[1]===A.w.find(y=>y[0]===x[0])[1]));
await lasso(270,240,460,430);let G=await st();ok('復原後位置一樣',near(G.b.x,A.b.x,.01)&&near(G.b.w,A.b.w,.01));
await drag(G.s.x+G.s.w,G.s.y+G.s.h,G.s.x-400,G.s.y-400);let H=await st();ok('縮到最小不會不見、不會翻過去',Math.max(H.s.w,H.s.h)>=15&&H.n===3,JSON.stringify(H.s));await shot('6-最小');
await drag(H.s.x+H.s.w/2,H.s.y+H.s.h/2,H.s.x+H.s.w/2+50,H.s.y+H.s.h/2);let I=await st();ok('很小時中間仍可移動',near(I.b.w,H.b.w,.01)&&near(I.s.x-H.s.x,50,1));
await lasso(580,280,620,320);let J=await st();ok('圈到一個點',J.n===1);{const cx=J.s.x+J.s.w/2,cy=J.s.y+J.s.h/2;await drag(cx+22,cy+22,cx+66,cy+66)}var K=await st();ok('一個點也能放大',K.b.w>J.b.w*1.8,JSON.stringify([J.b.w,K.b.w]));
await N.evaluate(()=>{const e=__hnqEditor();e.cam={scale:3,x:640,y:-700};e.cameraChanged();e.select(e.doc.pages[0].strokes)});await sleep(300);{const L=await st();ok('框比畫面高時操作列不會跑出去',L.s.y<152&&L.s.y+L.s.h>L.W[1]&&L.tb[3]<=L.W[1]&&L.tb[1]>=0,JSON.stringify(L.tb))}
await N.evaluate(()=>{const e=__hnqEditor();e.clearSelection();e.cam={scale:1.1,x:640,y:0};e.cameraChanged()});await lasso(580,280,640,340);K=await st();
await drag(K.s.x+300,K.s.y+200,K.s.x+301,K.s.y+200);ok('點空白處取消',(await st()).n===0);
const V=(await st()).w;await sleep(3500);await a.pg.reload();await sleep(3500);await a.pg.mainFrame().evaluate(()=>document.querySelector('#seg button[data-m=N]').click());await sleep(3500);
{const w=await a.N().evaluate(()=>__hnqEditor().doc.pages[0].strokes.map(s=>[s.id,s.style.width]));ok('關掉重開還在、大小沒變',JSON.stringify(w.sort())===JSON.stringify(V.sort()),w.length)}
console.log(a.errs);await a.close();console.log(bad?bad+' 項不過':'全部通過');process.exit(bad?1:0)})()
