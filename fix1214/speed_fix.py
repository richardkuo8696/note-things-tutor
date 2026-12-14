# 老師語速真的變快（他 12/14 14:24 回報「老師語速無法調整 沒效果」，14:25 選「App 端加速」）
# 原因：語速只是系統提示詞裡一句「講快一點」，Gemini 原生語音幾乎不理，而且只在連線時寫入。
# 做法：在播放端用 WSOLA（保持音高的時間伸縮）把老師的聲音加速 1.15／1.3／1.5 倍，改了設定下一段聲音就生效；
#       提示詞那句拿掉，避免和加速疊在一起。
# 用法：python3 speed_fix.py in.html out.html（套在 haiku_draw.py 之後）
import sys
s = open(sys.argv[1], encoding='utf-8').read()
if 'window.__tstretch' in s: raise SystemExit('already applied')
TS = r"""
/* 保持音高的加速（WSOLA，串流版）：每 40ms 一個窗、50% 重疊，在 ±6.7ms 內找最接近上一段自然延續的位置接上 */
const TStretch=(()=>{const N=960,H=480,S=160;const win=new Float32Array(N);for(let i=0;i<N;i++)win[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);
  let buf=new Float32Array(0),base=0,nom=0,prev=-1,ola=new Float32Array(N),R=1;
  const RATE={'0':1,'1':1.15,'2':1.3,'3':1.5};
  function rate(){try{return RATE[store.get('speed','0')]||1;}catch(e){return 1;}}
  function reset(){buf=new Float32Array(0);base=0;nom=0;prev=-1;ola=new Float32Array(N);}
  function best(p){if(prev<0)return 0;const q=prev+H-base;let bd=0,bv=-Infinity;for(let d=-S;d<=S;d+=4){const a=p+d-base;if(a<0)continue;let v=0;for(let j=0;j<N;j+=3)v+=buf[a+j]*buf[q+j];if(v>bv){bv=v;bd=d;}}return bd;}
  function run(f){const r=rate();if(r!==R){R=r;reset();}if(r===1)return f;
    const nb=new Float32Array(buf.length+f.length);nb.set(buf);nb.set(f,buf.length);buf=nb;const out=[];
    for(;;){const p=Math.round(nom);if(p+S+N>base+buf.length)break;if(prev>=0&&prev+H+N>base+buf.length)break;
      const st=Math.max(base,p+best(p)),a=st-base;for(let j=0;j<N;j++)ola[j]+=buf[a+j]*win[j];
      out.push(ola.slice(0,H));const no=new Float32Array(N);no.set(ola.subarray(H));ola=no;prev=st;nom+=H*r;
      const keep=Math.min(Math.round(nom)-S,prev+H);if(keep-base>4096){buf=buf.slice(keep-base);base=keep;}}
    const o=new Float32Array(out.length*H);out.forEach((x,i)=>o.set(x,i*H));return o;}
  function tail(){if(R===1){reset();return null;}const o=ola.slice(0,H);reset();return o;}
  return {run,tail,reset,rate};})();window.__tstretch=TStretch;
"""
R = [
 # 1 播放前先加速（AudioWorklet 路徑）
 ("node.port.postMessage({t:'push',d:f,r:rate,pr:pr()},[f.buffer]);on=true;setAI(true);}",
  "let g=f;try{g=TStretch.run(f);}catch(e){g=f;}if(!g.length){on=true;setAI(true);return;}node.port.postMessage({t:'push',d:g,r:rate,pr:pr()},[g.buffer]);on=true;setAI(true);}"),
 ("end(){if(node)node.port.postMessage({t:'end'});},",
  "end(){if(node){try{const t=TStretch.tail();if(t&&t.length)node.port.postMessage({t:'push',d:t,r:24000,pr:pr()},[t.buffer]);}catch(e){}node.port.postMessage({t:'end'});}},"),
 ("flush(){if(node)node.port.postMessage({t:'flush'});on=false;},",
  "flush(){try{TStretch.reset();}catch(e){}if(node)node.port.postMessage({t:'flush'});on=false;},"),
 ("const Player=(()=>{let node=null,ctx=null,on=false,ok=false,url='';",
  TS + "const Player=(()=>{let node=null,ctx=null,on=false,ok=false,url='';"),
 # 2 提示詞裡的語速句拿掉（改成真的加速）
 ("${({'1':'語速：比平常快一點，節奏明快。\\n','2':'語速：明顯比平常快，不拖長音。\\n','3':'語速：用你最快但仍清楚的語速。\\n'})[store.get('speed','0')]||''}", ""),
 # 3 設定的字
 ('<option value="1">快一點（請老師講快，聲音最自然）</option><option value="2">更快（請老師講得更快）</option><option value="3">最快（請老師用最快的語速）</option>',
  '<option value="1">快一點（1.15 倍）</option><option value="2">更快（1.3 倍）</option><option value="3">最快（1.5 倍）</option>'),
 ("(v==='0'?'，從現在起用正常語速說話':'，從現在起說快一點')",
  "'，聲音已經在播放端調好，你照平常的速度講就好，不用刻意講快'"),
]
for a, b in R:
    n = s.count(a)
    if n != 1: raise SystemExit('anchor count %d: %s' % (n, a[:80]))
    s = s.replace(a, b, 1)
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
