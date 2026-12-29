/* 課上很久，問開頭的事還答得出來（12/29）：丟掉的段落要留在「更早的內容」清單，各科都有。假 AI，約一分鐘。node longmem.js [off] */
process.env.TTSK=process.env.TTSK||'0.002';
const {open,sleep}=require('../../app/test/h'),OFF=process.argv.includes('off'),PAD='記得先把題目的條件一個一個列出來畫成圖再代數字進去這樣比較不會漏掉也比較容易檢查。'.repeat(14);
const Q=[['物理','空心球脫離時的角度餘弦是多少','空心球','合起來得到 cos θ 等於十一分之六。'],['複數','我算 (1+i)(3-i) 寫 2+2i 哪裡錯','找錯','正確答案是四加二 i。'],['微積分','教我泰勒級數，先列 4 節大綱','泰勒級數','先看四節大綱。',['直線模仿','跟著彎','通式','誤差']],['微積分','可以，開始教第一節','用直線模仿','所以直線是一加 x。']].concat([...'甲乙丙丁戊己庚辛壬癸子丑'].map((c,i)=>[i%2?'化學':'生物','換題。'+c+'是什麼',c+'的意思','所以'+c+'就是第 '+(i+1)+' 個。'])).concat([['物理','從頭開始教我物理','物理從頭','所以力是起點。'],['化學','換題。剛剛空心球和複數那題答案是多少','答','好。']]);
(async()=>{const a=await open({quiet:1,wait:3000,ls:Object.assign({mic_sv:'0',mixa_hedge:'0',mixa_pre:'0'},OFF?{mixa_lm:'0'}:{})}),B=[];let c=Q[0],hit=0,bad=0;const ck=(n,v)=>{if(!v)bad++;console.log(v?'過':'錯',n);};
 a.st.claude=async(b,k)=>{if(k==='h-topic')return JSON.stringify({subject:c[0],title:c[2],fixed:''});if(k!=='sbdraw'||/只輸出一個 JSON 物件/.test(JSON.stringify(b.messages)))return null;hit++;B.push({c,m:b.messages.map(m=>[].concat(m.content).map(x=>typeof x==='string'?x:x.text||'')).flat()});
  return JSON.stringify({title:c[2],frames:[{say:c[3],show:{o:c[4]?{kind:'steps',items:c[4]}:{kind:'card',term:c[2]}}},{say:PAD}],wait:true});};
 await a.L().evaluate(()=>document.querySelector('#vbtn').click());await sleep(1500);
 for(const q of Q){c=q;const h=hit;a.say(q[1],true);for(let i=0;i<100&&hit===h;i++)await sleep(80);if(hit===h)console.log('沒送出',q[1]);const n0=Date.now();while(Date.now()-n0<9000){await sleep(300);if(await a.L().evaluate(()=>{const l=window.__triLive;return !(l&&l.playEnd>performance.now());})&&Date.now()-n0>1000)break;}}
 const T=x=>(x.m.find(t=>/^【這堂課更早的內容】/.test(t))||''),at=q=>B.filter(x=>x.c===q)[0]||{m:[]},pre=T(at(Q[15])),end=T(at(Q[17]));if(process.env.V)console.log(pre+'\n----\n'+end);
 if(OFF)ck('關掉就沒有清單',!B.some(T));else{ck('換了很多科，開頭還在',/十一分之六/.test(pre)&&/2\+2i/.test(pre)&&/四加二 i/.test(pre));ck('大綱每一節的名字還在',/直線模仿.*跟著彎.*通式.*誤差/.test(pre));ck('一題一行，不長',pre.length<4900&&pre.split('\n').length<18);ck('清單在快取段裡，不是每次重送',B.filter(x=>T(x)).every(x=>x.m.indexOf(T(x))<x.m.length-1)&&new Set(B.map(T)).size<8);
  ck('說從頭教物理：那一句沒有舊清單',!T(at(Q[16])));ck('之後別科還記得、物理舊的不算',/四加二 i/.test(end)&&!/十一分之六/.test(end));}
 ck('沒有錯誤',!a.errs.length);await a.close();console.log(bad?'沒過 '+bad:'全部通過');process.exit(bad?1:0);})().catch(e=>{console.log(e);process.exit(1);});
