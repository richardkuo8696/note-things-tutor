// 圈選後用手指拖：框裡＝移動、四個角＝縮放、框外＝移動頁面、兩指＝縮放畫面；再製出來的也一樣；手掌、筆來了都不會弄亂。node app/test/lassofinger.js
const {open,sleep}=require('./h');(async()=>{const O=process.env.OUT,a=await open({touch:true});
await a.pg.mainFrame().evaluate(()=>document.querySelector('#seg button[data-m=N]').click());await sleep(3500);const N=a.N(),cdp=await a.pg.context().newCDPSession(a.pg);
let bad=0,A,B,x,y;const ok=(n,c,x)=>{c||bad++;console.log(c?'過':'不過',n,x===undefined?'':typeof x==='string'?x:JSON.stringify(x));if(!c&&process.env.V)console.log('  ',JSON.stringify(A),'\n  ',JSON.stringify(B))},near=(p,q,e=1.5)=>Math.abs(p-q)<=e;
const fr=await a.pg.mainFrame().evaluate(()=>{const f=[...document.querySelectorAll('iframe')].find(f=>/app-notes/.test(f.src)).getBoundingClientRect();return[f.left,f.top]});
const T=(type,pts,r=8)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1,q=r])=>({x:x+fr[0],y:y+fr[1],id,radiusX:q,radiusY:q}))});
const pen=(type,x,y,down)=>cdp.send('Input.dispatchMouseEvent',{type,x:x+fr[0],y:y+fr[1],pointerType:'pen',button:type==='mouseMoved'&&!down?'none':'left',buttons:down?1:0,clickCount:type==='mouseMoved'?0:1,force:down?.5:0});
const reset=()=>N.evaluate(()=>{const e=__hnqEditor(),p=e.doc.pages[0],S=[],mk=(id,f)=>{const pts=[];for(let k=0;k<40;k++)pts.push({...f(k/39),p:.5});S.push({id,pageId:p.id,kind:'pen',createdAt:0,style:{width:4,opacity:1,thinning:.6,smoothing:.55,streamline:.4,color:'#1d1d1f',brush:'fountain'},points:pts})};
 mk('a',t=>({x:300+t*160,y:300+Math.sin(t*9)*40}));mk('b',t=>({x:300+t*160,y:400}));mk('far',t=>({x:300+t*300,y:800}));
 e.clearSelection();e.doc.commit({kind:'strokes',removed:p.strokes,added:S});__hnqUI.set(s=>({...s,tool:'lasso',panel:null}));window.__nqCamStop?.();e.__flingStop();e.cam={scale:1.1,x:240,y:0};e.cameraChanged();e.input.penSeen=false;e.input.lastPenT=-1e9});
const sel=()=>N.evaluate(()=>{const e=__hnqEditor();e.select(e.doc.pages[0].strokes.filter(s=>/^[ab]$/.test(s.id)))});
const st=()=>N.evaluate(()=>{const e=__hnqEditor(),r=e.host.getBoundingClientRect(),c=e.cam,b=e.sel?.bounds,S=e.doc.pages.flatMap(p=>p.strokes),o=e.scene.selection;return{n:e.sel?.strokes.length||0,tot:S.length,cam:{...c},mode:e.mode,b:b&&{x:b.x,y:b.y,w:b.w,h:b.h},s:b&&{x:r.left+b.x*c.scale+c.x,y:r.top+b.y*c.scale+c.y,w:b.w*c.scale,h:b.h*c.scale},live:o&&[o.offset.x,o.offset.y,o.k||0],pts:JSON.stringify(S.map(s=>[Math.round(s.points[0].x*10),Math.round(s.points[0].y*10)]).sort()),wid:S.map(s=>s.style.width)}});
const drag=async(x0,y0,x1,y1,{r=8,end='touchEnd',mid}={})=>{await T('touchStart',[[x0,y0]],r);await sleep(20);for(let i=1;i<=14;i++){await T('touchMove',[[x0+(x1-x0)*i/14,y0+(y1-y0)*i/14]],r);await sleep(14)}if(mid)await mid();if(end)await T(end,[]);await sleep(300)};
const same=(p,q)=>near(p.cam.x,q.cam.x,.01)&&near(p.cam.y,q.cam.y,.01)&&p.cam.scale===q.cam.scale,mid=s=>[s.s.x+s.s.w/2,s.s.y+s.s.h/2];
const start=async()=>{await reset();await sleep(200);await sel();await sleep(500);return st()};

A=await start();[x,y]=mid(A);await drag(x,y,x+120,y+90,{mid:async()=>O&&a.pg.screenshot({path:O+'/drag.png'})});B=await st();
ok('一般圈選：手指從框裡拖，內容跟著走',B.s&&B.s.x-A.s.x>100&&B.s.x-A.s.x<=121&&B.s.y-A.s.y>75&&B.s.y-A.s.y<=91&&near(B.b.w,A.b.w,.01),B.s&&[B.s.x-A.s.x,B.s.y-A.s.y]);ok('頁面沒有動',same(A,B));ok('筆數一樣、還選著',B.tot===3&&B.n===2);
await N.evaluate(()=>__hnqEditor().undo());ok('復原一次就回原位',(await st()).pts===A.pts);

A=await start();const btn=await N.evaluate(()=>{const b=[...document.querySelectorAll('[role=toolbar] button')].find(b=>/再製/.test(b.getAttribute('aria-label')||b.textContent)).getBoundingClientRect();return[b.left+b.width/2,b.top+b.height/2]});
await T('touchStart',[btn]);await T('touchEnd',[]);await sleep(500);B=await st();ok('用手指按「再製」多出兩筆',B.tot===5&&B.n===2);[x,y]=mid(B);await drag(x,y,x+150,y+60);let C=await st();
ok('再製出來的：手指拖得動',C.s.x-B.s.x>125&&same(B,C)&&C.tot===5,[C.s.x-B.s.x,C.s.y-B.s.y]);ok('原本那份留在原位',JSON.parse(A.pts).every(p=>JSON.parse(C.pts).some(q=>q[0]===p[0]&&q[1]===p[1])));

A=await start();await drag(A.s.x+A.s.w,A.s.y+A.s.h,A.s.x+A.s.w*1.6,A.s.y+A.s.h*1.6);B=await st();ok('手指拉右下角：放大，左上角不動',B.b.w>A.b.w*1.35&&near(B.b.x,A.b.x,.5)&&near(B.b.y,A.b.y,.5)&&same(A,B),B.b.w/A.b.w);
await drag(B.s.x,B.s.y,B.s.x+B.s.w*.4,B.s.y+B.s.h*.4);C=await st();ok('手指拉左上角：縮小，右下角不動',C.b.w<B.b.w*.8&&near(C.b.x+C.b.w,B.b.x+B.b.w,.5),C.b.w/B.b.w);

A=await start();await drag(A.s.x+A.s.w+200,A.s.y+A.s.h+120,A.s.x+A.s.w+200,A.s.y+A.s.h-20);B=await st();ok('框外拖：移動頁面，內容不動、還選著',B.cam.y<A.cam.y-50&&B.pts===A.pts&&B.n===2,B.cam.y-A.cam.y);
const pinch=async(cx,cy,gap)=>{await T('touchStart',[[cx-40,cy,1]]);await sleep(gap);await T('touchStart',[[cx-40,cy,1],[cx+40,cy,2]]);for(let i=1;i<=12;i++){await T('touchMove',[[cx-40-i*8,cy,1],[cx+40+i*8,cy,2]]);await sleep(14)}await T('touchEnd',[]);await sleep(500)};
for(const g of[30,400]){A=await start();[x,y]=mid(A);await pinch(x,y,g);B=await st();ok('框裡兩指張開（隔 '+g+' 毫秒）：放大畫面，內容不動',B.cam.scale>A.cam.scale*1.3&&B.pts===A.pts&&B.n===2&&B.mode==='idle',B.cam.scale)}
A=await start();[x,y]=mid(A);await T('touchStart',[[x,y,1]]);for(let i=1;i<=4;i++)await T('touchMove',[[x+i*10,y,1]]);await T('touchStart',[[x+40,y,1],[x+140,y,2]]);const mm=await st();for(let i=1;i<=12;i++){await T('touchMove',[[x+40-i*6,y,1],[x+140+i*6,y,2]]);await sleep(14)}await T('touchEnd',[]);await sleep(500);B=await st();ok('剛拖一點第二指就下來：內容回原位、改成縮放',B.pts===A.pts&&B.cam.scale>A.cam.scale*1.2&&B.live[0]===0&&B.mode==='idle',[mm.live,B.cam.scale]);
await reset();await sleep(300);A=await st();await drag(500,400,500,280);B=await st();ok('沒有選取：手指照舊移動頁面',B.cam.y<A.cam.y-50&&B.pts===A.pts,B.cam.y-A.cam.y);

A=await start();[x,y]=mid(A);await drag(x,y,x+100,y,{r:30});B=await st();ok('手掌（接觸面大）在框裡滑：什麼都不動',B.pts===A.pts&&same(A,B)&&B.mode==='idle');
A=await start();[x,y]=mid(A);await T('touchStart',[[x,y,1]]);await T('touchMove',[[x+3,y,1,30]]);if(process.env.V)console.log(await N.evaluate(()=>{const i=__hnqEditor().input;return JSON.stringify([[...i.touches],[...i.late],[...i.rejected],i.__sf])}));for(let i=1;i<9;i++)await T('touchMove',[[x+i*12,y,1,30]]);await T('touchEnd',[]);await sleep(200);B=await st();ok('手掌先小後大：什麼都不動',B.pts===A.pts&&same(A,B)&&B.mode==='idle');
A=await start();[x,y]=mid(A);await drag(x,y,x+100,y,{end:'touchCancel'});B=await st();ok('系統判定是手掌而取消：回原位',B.pts===A.pts&&B.live[0]===0&&B.mode==='idle');
A=await start();[x,y]=mid(A);await T('touchStart',[[x,y,1]]);for(let i=1;i<=5;i++)await T('touchMove',[[x+i*12,y,1]]);await pen('mouseMoved',x+200,y+200);await sleep(80);B=await st();ok('剛拖就有筆靠近：當成手掌，回原位',B.pts===A.pts&&B.live[0]===0&&B.mode==='idle');for(let i=6;i<=12;i++)await T('touchMove',[[x+i*12,y,1]]);await T('touchEnd',[]);await sleep(200);B=await st();ok('之後那隻手再滑也不動',B.pts===A.pts&&same(A,B));
A=await start();[x,y]=mid(A);await pen('mouseMoved',x,y);await drag(x,y,x+100,y);B=await st();ok('筆剛離開 0.45 秒內的觸控：不動',B.pts===A.pts&&same(A,B));
await sleep(700);await drag(x,y,x+100,y);B=await st();ok('筆離開 0.7 秒後：手指拖得動',B.s.x-A.s.x>60&&same(A,B),B.s.x-A.s.x);
A=await start();[x,y]=mid(A);await drag(x,y,x+90,y,{end:null});await sleep(500);await T('touchStart',[[x+90,y,1],[x+300,y+200,2]]);for(let i=1;i<=8;i++){await T('touchMove',[[x+90+i*5,y,1],[x+300,y+200,2]]);await sleep(14)}await T('touchEnd',[]);await sleep(300);B=await st();ok('拖到一半另一隻手碰到紙：繼續拖，畫面不縮放',same(A,B)&&B.s.x-A.s.x>105,B.s.x-A.s.x);
A=await start();[x,y]=mid(A);await pen('mousePressed',x,y,1);for(let i=1;i<=8;i++)await pen('mouseMoved',x+i*10,y,1);await pen('mouseReleased',x+80,y);await sleep(200);B=await st();ok('筆照舊拖得動',near(B.s.x-A.s.x,80,2),B.s.x-A.s.x);
A=await start();[x,y]=mid(A);await T('touchStart',[[x,y]]);await T('touchEnd',[]);await sleep(200);B=await st();ok('手指點一下框裡：不動、還選著',B.pts===A.pts&&B.n===2&&B.mode==='idle');
console.log(a.errs);await a.close();console.log(bad?bad+' 項不過':'全部通過');process.exit(bad?1:0)})()
