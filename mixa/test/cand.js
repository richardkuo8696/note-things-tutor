/* 新架構：老師寫的「要讓學生看到什麼」有沒有把合適的圖放進給 Haiku 的 12 種候選（不用 AI）。node cand.js
   cand.txt 是 12/25 照口語新寫的一批，第一次跑的成績記在記憶裡；之後調過就不能再當「新題」。 */
const {open}=require('../../app/test/h'),fs=require('fs'),path=require('path');(async()=>{const a=await open({page:'new.html',wait:6000});const Q=fs.readFileSync(process.argv[2]||path.join(__dirname,'cand.txt'),'utf8').trim().split('\n').map(l=>l.split('|'));
const R=await a.L().evaluate(Q=>{const t=performance.now(),r=Q.map(q=>__mixCand(q[1],q[2],'',q[0]));return {r,ms:(performance.now()-t)/Q.length};},Q);
let h=0,h3=0;const miss=[];R.r.forEach((c,i)=>{const w=Q[i][3].split(','),p=c.findIndex(x=>w.includes(x));if(p>=0){h++;if(p<3)h3++;}else miss.push(Q[i][0]+'｜'+Q[i][1]+'｜要 '+w[0]+'｜給 '+c.slice(0,6));});
console.log('候選裡有',h,'/',Q.length,'；前 3 名',h3,'；每次',R.ms.toFixed(1),'ms\n'+miss.join('\n'));const P=await a.L().evaluate(()=>{const s=__mixFigSys();return [s.teach.length,s.draw.length];});console.log('說明字數：老師',P[0],'、畫圖員',P[1]);await a.close();process.exit();})()
