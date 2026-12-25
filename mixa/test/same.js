/* 聽寫晚確認、換一段時舊請求要停（12/25）：假 AI。node same.js */
const {open,sleep}=require('../../app/test/h');(async()=>{const a=await open({quiet:1,ls:{mic_sv:'0'}});let n=0,ab=0,bad=0;const hk=[];
a.pg.on('requestfailed',r=>{if(/\/claude\//.test(r.url()))ab++;});
a.st.claude=async(b,k)=>{const sys=JSON.stringify(b.system||'');if(/先接一句話/.test(sys)){hk.push(1);return '對';}if(k!=='sbdraw')return null;n++;const me=n;await sleep(3500);
  return JSON.stringify({title:'段'+me,frames:[{say:'第'+me+'段開始。看這條線。',show:{p:{kind:'number_line',min:0,max:9}}},{say:'再看這裡，一格一格往右走，慢慢靠近。'}],ask:'第 '+me+' 題，是多少？',key:'2，因為底是 1',no:'再看一下。'});};
await a.L().evaluate(()=>document.querySelector('#vbtn').click());await sleep(2500);
const turn=async(name,part,wait,fin,want)=>{const n0=n,t0=a.tts.length,ab0=ab;const T=Date.now();a.say(part,false);await sleep(wait);a.say(fin,true);await sleep(9000);const said=a.tts.slice(t0).join(''),c=n-n0,ok=c===want&&/段開始/.test(said);if(!ok)bad++;console.log(ok?'過':'錯',name,'| Sonnet',c,'次（該',want,'）取消',ab-ab0,'|',said.slice(0,70));};
await turn('開課','我想學積分',300,'我想學積分。',1);
await turn('只多句號','有時候要連續使用幾次才能算出來羅必達',3300,'有時候要連續使用幾次才能算出來羅必達。',1);
await turn('句尾多什麼','要連續使用原理是',3300,'要連續使用原理是什麼？',1);
const hk0=hk.length;
await turn('真的不一樣','我會微分給幾些人',3300,'我會微分跟極限了。',2);
await sleep(300);const L=await a.L().evaluate(()=>__triLog.lines.filter(x=>/沿用|停掉|沒確認|接話|補圖|重畫/.test(x)).join('\n'));console.log(L);console.log('學生',await a.L().evaluate(()=>__triLog.lines.filter(x=>/\[學生\]/.test(x)).join(' / ')));
if(hk0){bad++;console.log('錯：提問不該送 Haiku 判斷',hk0);}console.log('錯誤',a.errs);await a.close();console.log(bad||a.errs.length?'沒過 '+bad:'全部通過');process.exit(bad?1:0);})()
