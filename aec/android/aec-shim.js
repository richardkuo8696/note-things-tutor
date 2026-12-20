/* Note Things 回音消除測試版：每個頁面（含 iframe）載入前由 App 外殼注入。只有測試版 App（tw.richard.notes.aec）有 NTAecPort。
   1. getUserMedia（只要聲音時）改成 App 外殼收的、已扣掉老師聲音的 16 kHz 麥克風；外殼不能用就退回原本的。
   2. 所有接到喇叭（或接到要送去播放的 MediaStream）的聲音節點，旁邊多接一條到「參考」：連同播出時間傳給外殼，讓它知道要扣掉什麼。
   網頁其他程式（人聲偵測、聽寫、老師）完全不用改。 */
(function () {
  'use strict';
  if (window.__ntAec) return;
  var P = window.NTAecPort;
  if (!P || !window.AudioContext || !window.AudioWorkletNode) return;
  var A = window.__ntAec = { ok: false, ab: false, stats: null, err: '', refSent: 0, pcmIn: 0 };

  var SRC = "class S extends AudioWorkletProcessor{constructor(){super();this.N=16000;this.b=new Float32Array(this.N);this.w=0;this.r=0;this.k=16000/sampleRate;this.pos=0;this.started=false;" +
    "this.port.onmessage=e=>{const a=e.data;for(let i=0;i<a.length;i++){this.b[this.w]=a[i]/32768;this.w=(this.w+1)%this.N;}" +
    "let fill=(this.w-this.r+this.N)%this.N;if(fill>2400){this.r=(this.w-800+this.N)%this.N;this.pos=0;}};}" +
    "process(i,o){const out=o[0][0];let fill=(this.w-this.r+this.N)%this.N;if(!this.started){if(fill<480){out.fill(0);return true;}this.started=true;}" +
    "for(let j=0;j<out.length;j++){fill=(this.w-this.r+this.N)%this.N;if(fill<2){out[j]=0;this.started=fill>0;continue;}" +
    "const a=this.b[this.r],b=this.b[(this.r+1)%this.N];out[j]=a+(b-a)*this.pos;this.pos+=this.k;while(this.pos>=1){this.pos-=1;this.r=(this.r+1)%this.N;}}return true;}}" +
    "registerProcessor('nt-aec-src',S);" +
    /* 參考：混成單聲道 → 兩級低通 → 降到 16 kHz → 每 20 ms 一包（附 AudioContext 時間）；沒聲音只送「靜音」 */
    "class T extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.next=0;this.j=0;this.prev=0;this.f0=-1;this.o=new Int16Array(320);this.n=0;this.m0=0;this.pk=0;" +
    "const fc=Math.min(7200,sampleRate*0.45),w=2*Math.PI*fc/sampleRate,q=0.7071,al=Math.sin(w)/(2*q),c=Math.cos(w),a0=1+al;" +
    "this.b0=(1-c)/2/a0;this.b1=(1-c)/a0;this.b2=this.b0;this.a1=-2*c/a0;this.a2=(1-al)/a0;this.z=[0,0,0,0,0,0,0,0];}" +
    "lp(x,s){const z=this.z,y=this.b0*x+z[s];z[s]=this.b1*x-this.a1*y+z[s+1];z[s+1]=this.b2*x-this.a2*y;return y;}" +
    "process(inp){const ch=inp[0];if(this.f0<0)this.f0=currentFrame;const L=128;" +
    "for(let i=0;i<L;i++){let x=0;if(ch&&ch.length){for(let c=0;c<ch.length;c++)x+=ch[c][i];x/=ch.length;}" +
    "x=this.lp(this.lp(x,0),2);" +
    "while(this.next<=this.j){const fr=1-(this.j-this.next);const y=this.prev+(x-this.prev)*fr;" +
    "if(this.n===0)this.m0=this.next;const v=Math.max(-1,Math.min(1,y));this.o[this.n++]=v*32767;const av=v<0?-v:v;if(av>this.pk)this.pk=av;" +
    "if(this.n===320){const t=(this.f0+this.m0)/sampleRate;if(this.pk>2e-5){const d=this.o.slice();this.port.postMessage({t:t,d:d},[d.buffer]);}else this.port.postMessage({t:t,d:null});this.n=0;this.pk=0;}" +
    "this.next+=this.r;}this.prev=x;this.j++;}return true;}}" +
    "registerProcessor('nt-aec-tap',T);";
  var modUrl = null;
  function addMod(ctx) {
    var urls = [modUrl, 'data:text/javascript;charset=utf-8,' + encodeURIComponent(SRC)];
    try { urls.push(URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' }))); } catch (e) {}
    var i = 0;
    function tryNext() {
      while (i < urls.length && !urls[i]) i++;
      if (i >= urls.length) return Promise.reject(new Error('worklet'));
      var u = urls[i++];
      return ctx.audioWorklet.addModule(u).then(function () { modUrl = u; }, tryNext);
    }
    return tryNext();
  }

  /* ---------- 外殼訊息 ---------- */
  var waiters = [], micNode = null;
  P.onmessage = function (e) {
    var d = e.data;
    if (d instanceof ArrayBuffer) { A.pcmIn++; if (micNode) micNode.port.postMessage(new Int16Array(d)); return; }
    var j; try { j = JSON.parse(d); } catch (x) { return; }
    if (j.t === 'hello') { A.ok = true; A.ab = !!j.ab; A.mode = j.mode; }
    else if (j.t === 'pcm') { A.pcmIn++; if (micNode) { var s = atob(j.b), n = s.length >> 1, a = new Int16Array(n); for (var i = 0; i < n; i++) { var v = s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8); a[i] = v > 32767 ? v - 65536 : v; } micNode.port.postMessage(a); } }
    else if (j.t === 'started' || j.t === 'error') { if (j.t === 'error') A.err = j.m || 'error'; var w = waiters; waiters = []; w.forEach(function (f) { f(j); }); }
    else if (j.t === 'stats') A.stats = j;
  };
  try { P.postMessage(JSON.stringify({ t: 'hi' })); } catch (e) {}

  /* ---------- 1. 參考聲音 ---------- */
  var oc = AudioNode.prototype.connect, od = AudioNode.prototype.disconnect;
  var MSD = window.MediaStreamAudioDestinationNode;
  function isOut(n) { return n && (n instanceof AudioDestinationNode || (MSD && n instanceof MSD)); }
  function sendRef(kind, perf, pcm) {
    var n = pcm ? pcm.length : 320;
    if (A.ab) {
      var buf = new ArrayBuffer(32 + (pcm ? n * 2 : 0)), h = new Float64Array(buf, 0, 4);
      h[0] = kind; h[1] = perf; h[2] = performance.now(); h[3] = n;
      if (pcm) new Int16Array(buf, 32).set(pcm);
      try { P.postMessage(buf); A.refSent++; } catch (e) {}
    } else if (A.ok) {
      var b = new ArrayBuffer(32 + (pcm ? n * 2 : 0)), hh = new Float64Array(b, 0, 4);
      hh[0] = kind; hh[1] = perf; hh[2] = performance.now(); hh[3] = n;
      if (pcm) new Int16Array(b, 32).set(pcm);
      var u = new Uint8Array(b), s = '';
      for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
      try { P.postMessage(JSON.stringify({ t: 'ref', b: btoa(s) })); A.refSent++; } catch (e) {}
    }
  }
  function bus(ctx) {
    if (!ctx || ctx.__ntAecOwn || (window.OfflineAudioContext && ctx instanceof OfflineAudioContext)) return null;
    if (ctx.__ntBus) return ctx.__ntBus;
    var g = ctx.createGain(); g.__ntTap = true; ctx.__ntBus = g;
    addMod(ctx).then(function () {
      var t = new AudioWorkletNode(ctx, 'nt-aec-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'max' });
      t.port.onmessage = function (e) {
        var m = e.data, perf, ots = null;
        try { ots = ctx.getOutputTimestamp && ctx.getOutputTimestamp(); } catch (x) {}
        if (ots && ots.performanceTime > 0) perf = ots.performanceTime + (m.t - ots.contextTime) * 1000;
        else perf = performance.now() + (m.t - ctx.currentTime + (ctx.outputLatency || 0) + (ctx.baseLatency || 0)) * 1000;
        sendRef(m.d ? 1 : 2, perf, m.d);
      };
      oc.call(g, t);
    }, function () {});
    return g;
  }
  AudioNode.prototype.connect = function (dst) {
    var r = oc.apply(this, arguments);
    try {
      if (isOut(dst) && !this.__ntTap && !(this.context && this.context.__ntAecOwn)) {
        var b = bus(this.context);
        if (b) { if (!this.__ntTo) this.__ntTo = new Set(); if (!this.__ntTo.size) oc.call(this, b); this.__ntTo.add(dst); }
      }
    } catch (e) {}
    return r;
  };
  AudioNode.prototype.disconnect = function (a) {
    var r = od.apply(this, arguments);
    try {
      if (this.__ntTo && this.__ntTo.size) {
        if (!arguments.length || typeof a === 'number') this.__ntTo.clear(); else if (isOut(a)) this.__ntTo.delete(a);
        if (!this.__ntTo.size && this.context && this.context.__ntBus) { try { od.call(this, this.context.__ntBus); } catch (e) {} }
      }
    } catch (e) {}
    return r;
  };

  /* ---------- 2. 麥克風 ---------- */
  var md = navigator.mediaDevices;
  if (!md || !md.getUserMedia) return;
  var orig = md.getUserMedia.bind(md);
  var mctx = null, mdest = null, live = 0, starting = null;
  function startNative() {
    if (starting) return starting;
    starting = new Promise(function (res, rej) {
      var to = setTimeout(function () { rej(new Error('timeout')); }, 65000);
      waiters.push(function (j) { clearTimeout(to); j.t === 'started' ? res() : rej(new Error(j.m || 'error')); });
      try { P.postMessage(JSON.stringify({ t: 'start' })); } catch (e) { clearTimeout(to); rej(e); }
    }).then(function () {
      if (mctx) return;
      try { mctx = new AudioContext({ latencyHint: 'interactive' }); } catch (e) { mctx = new AudioContext(); }
      mctx.__ntAecOwn = true;
      return addMod(mctx).then(function () {
        micNode = new AudioWorkletNode(mctx, 'nt-aec-src', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
        mdest = mctx.createMediaStreamDestination();
        oc.call(micNode, mdest);
        return mctx.resume();
      });
    });
    starting.catch(function () { starting = null; });
    return starting;
  }
  function release() {
    live = Math.max(0, live - 1);
    if (!live) { try { P.postMessage(JSON.stringify({ t: 'stop' })); } catch (e) {} starting = null; }
  }
  md.getUserMedia = function (c) {
    if (!c || !c.audio || c.video || A.off) return orig(c);
    return startNative().then(function () {
      try { mctx.resume(); } catch (e) {}
      var tr = mdest.stream.getAudioTracks()[0].clone(), stopped = false, st = tr.stop.bind(tr);
      tr.stop = function () { if (!stopped) { stopped = true; release(); } st(); };
      live++;
      A.using = true;
      return new MediaStream([tr]);
    }, function (e) { A.err = String(e && e.message || e); A.using = false; return orig(c); });
  };
})();
