/* Haiku 接話（12/25）：假 AI。node hk.js；Sonnet 假裝要 4 秒，Haiku 0.6 秒 */
const {open,sleep}=require('../../app/test/h');(async()=>{const a=await open({quiet:1,ls:{mic_sv:'0'}});let n=0,mode='',hkN=0,judge='ok',late=0;const U=[];
a.st.claude=async(b,k)=>{const sys=JSON.stringify(b.system||'');if(/先接一句話/.test(sys)){hkN++;await sleep(late?6000:400);return mode;}
 if(k!=='sbdraw')return null;U.push(JSON.stringify(b.messages));n++;await sleep(2500);return JSON.stringify({title:'段'+n,frames:[{say:'第'+n+'段開始。看這條線。',show:{p:{kind:'number_line',min:0,max:9}}}],ask:'第 '+n+' 題，底下的面積是多少？',key:'2，因為底是 1、高是 2',ans:['2','二'],ok:'對，底乘高就是二。',no:'還差一點，看一下高是多少。',hint:'先看底是多少。',judge});};
await a.L().evaluate(()=>document.querySelector('#vbtn').click());await sleep(2500);
const R=[];const turn=async(name,s,m,o={})=>{mode=m;judge=o.judge||'ok';late=o.late||0;const c=n,h0=hkN,t0=a.tts.length;a.say(s);const T=Date.now();let first=0;while((n===c||!/底下的面積是多少/.test(a.tts.slice(t0).join('')))&&Date.now()-T<20000){if(!first&&a.tts.length>t0)first=Date.now()-T;await sleep(30);}
 await sleep(4500);const said=a.tts.slice(t0).join('');R.push([name,'Haiku '+(hkN-h0),'出聲 '+(first/1000).toFixed(1),said.slice(0,60)]);};
await turn('開課','我想學積分','');
await turn('程式認得','二','');
await turn('複雜答對','應該是底乘上高然後會得到二這個數字','對｜對，底乘高就是二。');
await turn('答錯','我覺得面積應該會等於五個單位','錯｜還差一點，看一下高是多少。');
await turn('沒把握','我覺得好像跟那個高有一點關係','略');
await turn('Haiku 太慢','應該是底乘上高然後會得到二這個數字','對｜對，底乘高就是二。',{late:1});
await turn('判斷相反','我覺得面積應該會等於三個單位','對｜對，底乘高就是二。',{judge:'no'});
await turn('他提問','為什麼面積是底乘高','對｜不該出現。');
await sleep(500);
console.log(R.map(r=>r.join(' | ')).join('\n'));console.log(await a.L().evaluate(()=>JSON.stringify(__mixHk())+'\n'+__triLog.lines.filter(x=>/Haiku|接話|這一節|費用/.test(x)).join('\n')+'\n'+__lessonCost.text()));
console.log('給 Sonnet 的說明：',U.map(u=>/他剛回答你的問題/.test(u)?'有':/剛考過他/.test(u)?'往前':'-').join(' '));
await a.L().evaluate(()=>NTQuota.open());await sleep(700);await a.sh('/tmp/cost.png');
console.log('錯誤',a.errs);await a.close();process.exit();})()
