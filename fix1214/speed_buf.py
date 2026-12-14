#!/usr/bin/env python3
"""有存貨才加速：PR 24 的 WSOLA 播得比 Gemini 送得快，存貨播完就停頓（一段一段）。
改成依「已排隊還沒播的秒數」決定每一窗的倍率：存貨 <0.4 秒用 1 倍，>1.0 秒用使用者選的倍速，中間線性。
不再因倍率改變而 reset（會丟掉緩衝、造成爆音），只有使用者的設定變了才 reset。套在 reconnect_fix 之後。"""
import sys
p=sys.argv[1] if len(sys.argv)>1 else 'index.html'
s=open(p,encoding='utf-8').read()
if '__tsBuf' in s: sys.exit('已套用')
def rep(a,b):
    global s
    assert s.count(a)==1,('錨點',a[:60],s.count(a))
    s=s.replace(a,b)
rep("let buf=new Float32Array(0),base=0,nom=0,prev=-1,ola=new Float32Array(N),R=1;",
    "let buf=new Float32Array(0),base=0,nom=0,prev=-1,ola=new Float32Array(N),R=1,endT=0;const LO=0.4,HI=1.0;\n  /* 估計播放端還有幾秒沒播（每次送出的秒數累加，扣掉經過的時間） */\n  function queued(){return Math.max(0,endT-performance.now()/1000);}\n  function sent(n){const now=performance.now()/1000;endT=Math.max(endT,now+0.35)+n/24000;}")
rep("function reset(){buf=new Float32Array(0);base=0;nom=0;prev=-1;ola=new Float32Array(N);}",
    "function reset(){buf=new Float32Array(0);base=0;nom=0;prev=-1;ola=new Float32Array(N);}\n  function flushQ(){endT=0;}")
rep("function run(f){const r=rate();if(r!==R){R=r;reset();}if(r===1)return f;",
    "function run(f){const r0=rate();if(r0!==R){R=r0;reset();}if(r0===1){sent(f.length);return f;}let qd=queued();")
rep("out.push(ola.slice(0,H));const no=new Float32Array(N);no.set(ola.subarray(H));ola=no;prev=st;nom+=H*r;",
    "out.push(ola.slice(0,H));const no=new Float32Array(N);no.set(ola.subarray(H));ola=no;prev=st;qd+=H/24000;const r=1+(r0-1)*Math.max(0,Math.min(1,(qd-LO)/(HI-LO)));nom+=H*r;")
rep("const o=new Float32Array(out.length*H);out.forEach((x,i)=>o.set(x,i*H));return o;}",
    "const o=new Float32Array(out.length*H);out.forEach((x,i)=>o.set(x,i*H));sent(o.length);return o;}")
rep("function tail(){if(R===1){reset();return null;}const o=ola.slice(0,H);reset();return o;}",
    "function tail(){if(R===1){reset();return null;}const o=ola.slice(0,H);reset();sent(o.length);return o;}")
rep("return {run,tail,reset,rate};})();window.__tstretch=TStretch;",
    "return {run,tail,reset,rate,flushQ,queued};})();window.__tstretch=TStretch;window.__tsBuf=1;")
rep("flush(){try{TStretch.reset();}catch(e){}",
    "flush(){try{TStretch.reset();TStretch.flushQ();}catch(e){}")
open(p,'w',encoding='utf-8').write(s)
print('ok')
