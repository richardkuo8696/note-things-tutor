/* 語音播放／收音的音訊執行緒（取自主程式 audio_snip） */
const PRE=0.25,STEP=0.15,MAXT=1.2;
class TutorPlay extends AudioWorkletProcessor{
  constructor(){super();this.N=1<<19;this.b=new Float32Array(this.N);this.w=0;this.r=0;this.st=0;this.end=false;this.tgt=PRE;this.sr=24000;this.pr=1;
    this.g=0;this.last=0;this.lastPush=0;this.bs=0;this.under=0;this.starts=0;this.maxBuf=0;this.on=false;
    this.port.onmessage=e=>{const m=e.data;
      if(m.t==='push'){const d=m.d;if(m.r)this.sr=m.r;if(m.pr)this.pr=m.pr;this.grow(d.length);const N=this.N,b=this.b;let w=this.w;for(let i=0;i<d.length;i++){b[w%N]=d[i];w++;}this.w=w;this.lastPush=currentTime;
        if(this.st===0){this.st=1;this.end=false;this.tgt=PRE+(this.tgt-PRE)*0.8;this.bs=currentTime;}else{this.end=false;if(this.st===1&&this.bs<0)this.bs=currentTime;}this.note(true);}
      else if(m.t==='end'){this.end=true;}
      else if(m.t==='flush'){this.r=this.w;this.st=0;this.end=false;this.g=0;this.note(false);}
      else if(m.t==='cfg'){if(m.pr)this.pr=m.pr;}
      else if(m.t==='stat'){this.port.postMessage({t:'stat',under:this.under,starts:this.starts,tgt:this.tgt,buf:(this.w-this.r)/this.sr,maxBuf:this.maxBuf,st:this.st,uT:this.uT});}};}
  grow(n){const used=Math.ceil(this.w-Math.floor(this.r))+4;if(used+n<this.N)return;let M=this.N;while(used+n>=M)M*=2;const nb=new Float32Array(M),s=Math.max(0,Math.floor(this.r)-2);for(let i=s;i<this.w;i++)nb[i%M]=this.b[i%this.N];this.b=nb;this.N=M;}
  note(on){if(on===this.on)return;this.on=on;this.port.postMessage({t:'on',on,under:this.under});}
  process(_,outs){const o=outs[0][0];if(!o)return true;const N=this.N,b=this.b,step=this.sr/sampleRate*this.pr;let r=this.r;const w=this.w;
    if(this.st===1){const av=(w-r)/this.sr;/* 固定播放延遲：從這段第一包到開始播放一律等 tgt 秒（不管片段多大），送得比即時快就自然越墊越多 */if(av>0&&(this.end||(this.bs>=0&&(currentTime-this.bs>=this.tgt||av>=this.tgt*3)))){this.st=2;this.starts++;}
      else if(av<=0&&this.end){this.st=0;this.note(false);}
      else if(av<=0&&currentTime-this.lastPush>1.5){this.st=0;this.note(false);}}
    for(let i=0;i<o.length;i++){
      if(this.st===2&&r+2<w){if(this.t0===undefined)this.t0=currentTime;const k=Math.floor(r),f=r-k,x0=b[(k-1+N)%N],x1=b[k%N],x2=b[(k+1)%N],x3=b[(k+2)%N];
        const c1=0.5*(x2-x0),c2=x0-2.5*x1+2*x2-0.5*x3,c3=0.5*(x3-x0)+1.5*(x1-x2);const v=((c3*f+c2)*f+c1)*f+x1;
        if(this.g<1)this.g=Math.min(1,this.g+1/96);this.last=v*this.g;o[i]=this.last;r+=step;}
      else{if(this.st===2){if(this.end){this.st=0;}else{this.st=1;this.bs=-1;this.under++;(this.uT=this.uT||[]).push(+(currentTime-this.t0).toFixed(2));this.tgt=Math.min(MAXT,this.tgt+STEP);}this.g=0;}
        this.last*=0.985;o[i]=this.last;}}
    this.r=r;const bf=(w-r)/this.sr;if(bf>this.maxBuf)this.maxBuf=bf;
    if(this.st===0&&this.on)this.note(false);
    return true;}}
registerProcessor('tutor-play',TutorPlay);
class TutorMic extends AudioWorkletProcessor{
  constructor(){super();this.ratio=sampleRate/16000;this.pos=0;this.out=new Float32Array(1600);this.n=0;this.pk=0;
    const fc=Math.min(7000,sampleRate*0.45),q=[0.5412,1.3066];this.bq=q.map(Q=>{const w0=2*Math.PI*fc/sampleRate,al=Math.sin(w0)/(2*Q),cs=Math.cos(w0),a0=1+al;
      return {b0:(1-cs)/2/a0,b1:(1-cs)/a0,b2:(1-cs)/2/a0,a1:-2*cs/a0,a2:(1-al)/a0,x1:0,x2:0,y1:0,y2:0};});this.prev=0;}
  process(ins){const c=ins[0]&&ins[0][0];if(!c)return true;
    for(let i=0;i<c.length;i++){let x=c[i];const a=x<0?-x:x;if(a>this.pk)this.pk=a;
      for(const s of this.bq){const y=s.b0*x+s.b1*s.x1+s.b2*s.x2-s.a1*s.y1-s.a2*s.y2;s.x2=s.x1;s.x1=x;s.y2=s.y1;s.y1=y;x=y;}
      while(this.pos<1){this.out[this.n++]=this.prev+(x-this.prev)*this.pos;this.pos+=this.ratio;
        if(this.n===this.out.length){this.port.postMessage({pcm:this.out,peak:this.pk},[this.out.buffer]);this.out=new Float32Array(1600);this.n=0;this.pk=0;}}
      this.pos-=1;this.prev=x;}
    return true;}}
registerProcessor('tutor-mic',TutorMic);