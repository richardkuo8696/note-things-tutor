/* 收音：轉成 16 kHz PCM（取自 lite-beta/worklet.js） */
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