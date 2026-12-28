/* 「一條線」的思考中光暈（12/22 Richard：最外圍的光暈重新設計，中間亮一個點很怪）
   中間什麼都不放。你講完，光從底部那條線的左右兩端流出去，沿著螢幕邊往上、往下爬，在上緣中央會合；
   思考時整圈柔光像水一樣慢慢流動、有厚有薄；第一張圖一出來，光沿原路收回線裡。
   筆或游標靠近，那一側的光會湧過去；點一下，光從手指的位置盪到邊框。
   光在按鈕後面，不會把按鈕染色。只用一張低解析度的 WebGL 畫布（放大後自然柔和），顏色跟著風格固定（深色＝金、淺色＝紅）。
   app/build.py 把 MIX A 的 const WAIT=(()=>{…})() 換成優先用這裡；nt_dev_line=0 或沒有這支時照舊用原本的動畫。
   介面跟正式版的 WAIT 一樣：start()／end()／on()；什麼時候亮由下面的 tick() 決定。 */
if ((() => { try { return localStorage.getItem('nt_dev_line') !== '0' && localStorage.getItem('nt_dev_ui2') !== '0'; } catch (e) { return true; } })()) window.__lnGlow = env => {
  'use strict';
  const HUE = { gold: [226, 164, 52], light: [255, 62, 38], dark: [255, 184, 56], paper: [206, 72, 46], sepia: [214, 116, 36], mint: [0, 200, 158], matcha: [128, 190, 30], ocean: [20, 132, 255], sakura: [255, 84, 142], lavender: [146, 92, 255], nordic: [52, 146, 226], contrast: [255, 62, 38], midnight: [64, 178, 255], chalk: [255, 158, 142], forest: [38, 200, 96], blueprint: [60, 156, 255], aurora: [40, 236, 190], coffee: [230, 130, 40], sunset: [255, 112, 40], neon: [255, 40, 204], oled: [255, 184, 56] };
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
uniform vec2 R;uniform float S,T,F,A,LY,D,B;uniform vec3 H;uniform vec3 M;uniform vec3 K[4];
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y*S-gl_FragCoord.y)/S;            /* CSS 像素，左上為原點 */
  vec2 c=p-R*.5,u=normalize(c/(R*.5)+1e-4);                      /* 繞一圈的方向，頭尾相接沒有接縫 */
  float n=smoothstep(.12,.88,ns(u*1.25+vec2(T*.24,-T*.18)+7.)*.7+ns(u*2.3+vec2(-T*.33,T*.27)+31.)*.3);
  float s=abs(p.y-LY)+min(p.x,R.x-p.x),far=max(LY,R.y-LY)+R.x*.5; /* 從線的兩端沿著邊走的距離 */
  float hd=F*(far+620.),on=smoothstep(0.,1.,clamp((hd-s)/600.,0.,1.)),tip=on*(1.-on)*4.*(1.-smoothstep(.8,1.,F));
  float near=0.;if(M.z>0.){float g=length(p-M.xy);near=exp(-g*g/(B*B*40.))*M.z;}
  float rp=0.;for(int i=0;i<4;i++){if(K[i].z>=0.){float a=K[i].z,g=length(p-K[i].xy)-a*max(R.x,R.y)*.9;rp+=exp(-g*g/(6000.+a*16000.))*(1.-a)*(1.-a);}}
  float w=B*(.62+.75*n+.7*near+.35*tip+.5*rp)*mix(.3,1.,on);
  vec4 g=vec4(p,R-p);                                            /* 四邊的光各自往內照，疊起來轉角自然圓順 */
  vec4 e1=exp(-g/w),e2=exp(-g/(w*3.)),e3=exp(-g/(B*.2));
  float soft=1.-(1.-e1.x)*(1.-e1.y)*(1.-e1.z)*(1.-e1.w),haze=1.-(1.-e2.x)*(1.-e2.y)*(1.-e2.z)*(1.-e2.w),rim=1.-(1.-e3.x)*(1.-e3.y)*(1.-e3.z)*(1.-e3.w);
  float k=1.+.5*near+.45*tip+.7*rp,br=on*A*(.94+.06*sin(T*1.7))*k;
  float e=(soft*(.34+.3*n)+haze*(.1+.07*n)+rim*.42)*br+rp*.03*A;e=1.-exp(-e*1.35);
  float dm=min(min(g.x,g.y),min(g.z,g.w));e*=1.-smoothstep(B*5.,B*9.,dm)*(1.-min(1.,rp*3.));
  vec3 col=D>.5?mix(H,vec3(1.,.96,.86),smoothstep(.42,.9,e)*.7):mix(mix(H,vec3(1.,.62,.36),.5),H,smoothstep(.04,.5,e));
  float z=(h2(gl_FragCoord.xy+fract(T))-.5)/200.;e=clamp(e+z*step(.004,e),0.,1.);
  gl_FragColor=D>.5?vec4(col*e,e*.6):vec4(col*e,e);
}`;
  let cv = null, gl = null, U = null, raf = 0, t0 = 0, off = 0,  fin = 0, th = null, RM = false, lis = false, ptr = null, mz = 0, taps = [], dead = false;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), io = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
  const pick = () => { let k = '', d = false; try { const e = document.documentElement.dataset; k = e.ntskin || (e.u2look === 'gold' ? 'gold' : ''); } catch (e) {} try { d = !!env.dark(); } catch (e) {} if (!HUE[k]) k = d ? 'dark' : 'light'; let cu = null; try { const R = document.documentElement, m = R.dataset.u2look === 'custom' && /^#([0-9a-f]{6})$/i.exec(R.style.getPropertyValue('--u2acc').trim()); if (m) { const n = parseInt(m[1], 16), v = [n >> 16, n >> 8 & 255, n & 255], b = 235 / Math.max(60, ...v); cu = v.map(x => Math.min(255, x * b)); k = 'cu' + n; } } catch (e) {}   /* 自訂顏色：光暈跟著重點色，提亮到像光 */ if (cu) return { k, h: cu.map(v => v / 255), d }; return { k, h: HUE[k].map(v => v / 255), d }; };
  function make() {
    cv = document.createElement('canvas'); cv.id = 'lnGlow'; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none;z-index:4'; document.body.appendChild(cv);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; dead = true; soft(); });
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) { dead = true; return; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = {}; ['R', 'S', 'T', 'F', 'A', 'LY', 'D', 'B', 'H', 'M', 'K'].forEach(n => U[n] = gl.getUniformLocation(pr, n));
  }
  /* 沒有 WebGL：退成一圈靜態柔光，淡入淡出 */
  const soft = () => { if (!cv || !th) return; const c = th.h.map(v => Math.round(v * 255)).join(','); cv.style.boxShadow = `inset 0 0 26px rgba(${c},.75),inset 0 0 80px rgba(${c},.35)`; cv.style.transition = 'opacity .4s'; };
  const lineY = () => { try { const y = window.__ntLine.st().LY; if (y > 0) return y; } catch (e) {} return innerHeight - 95; };
  const onMove = e => { ptr = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onDown = e => { onMove(e); taps.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (taps.length > 4) taps.shift(); };
  function listen(on) { if (on === lis) return; lis = on; const f = on ? addEventListener : removeEventListener, o = { passive: true, capture: true }; f('pointermove', onMove, o); f('pointerdown', onDown, o); }
  function draw(now) {
    raf = requestAnimationFrame(draw); if (!gl) return;
    if (!off && now - t0 > 1200 && now - tP < 30 && !(ptr && now - ptr.t < 1800)) return; tP = now;   /* 流動很慢，一秒 30 格就夠順、省電；進退場和碰觸時才全速 */
    const W = innerWidth, H = innerHeight, s = Math.min(.5, 420 / Math.max(W, H) + .06), cw = Math.round(W * s), ch = Math.round(H * s); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; } gl.viewport(0, 0, cw, ch);
    const t = Math.max(0, now - t0), i = clamp(t / 1100, 0, 1), o = off ? clamp((now - off) / 620, 0, 1) : 0;
    const F = RM ? 1 : off ? Math.min(io(i), 1 - io(o)) : io(i), A = RM ? Math.min(clamp(t / 400, 0, 1), 1 - o) : clamp(t / 200, 0, 1) * (1 - o * o * o);
    const pv = ptr ? clamp(1 - (now - ptr.t - 900) / 900, 0, 1) : 0; mz += (pv - mz) * .12;
    const K = new Float32Array(12); for (let j = 0; j < 4; j++) { const q = taps[j], a = q ? (now - q.t) / 1100 : 2; K.set(a < 1 && !RM ? [q.x, q.y, Math.max(0, a)] : [0, 0, -1], j * 3); }
    gl.uniform2f(U.R, W, H); gl.uniform1f(U.S, ch / H); gl.uniform1f(U.T, t / 1000 * (RM ? .2 : 1) + 3); gl.uniform1f(U.F, F); gl.uniform1f(U.A, A); gl.uniform1f(U.LY, lineYv); gl.uniform1f(U.D, th.d ? 1 : 0); gl.uniform1f(U.B, clamp(Math.min(W, H) * .032, 13, 30));
    gl.uniform3fv(U.H, th.h); gl.uniform3f(U.M, ptr ? ptr.x : 0, ptr ? ptr.y : 0, RM ? 0 : mz); gl.uniform3fv(U.K, K); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let lineYv = 0, tP = 0;
  function stop() { cancelAnimationFrame(raf); raf = 0; clearTimeout(fin); off = 0; listen(false); taps = []; if (cv) cv.style.display = 'none'; }
  function show() {
    if (!cv) { try { make(); } catch (e) { gl = null; dead = true; console.warn('[line] glow', e); } }
    try { env.hideIdle(); } catch (e) {}
    th = pick(); try { RM = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    clearTimeout(fin); off = 0; ptr = null; mz = 0; taps = []; lineYv = lineY(); t0 = performance.now(); cv.style.display = 'block'; if (dead) { soft(); cv.style.opacity = 1; } listen(true); cancelAnimationFrame(raf); raf = requestAnimationFrame(draw);
    try { env.log('MIX A', '思考光暈亮起（' + th.k + '）'); } catch (e) {}
  }
  function hide(why) { if (!raf || off) return; off = performance.now(); if (dead) cv.style.opacity = 0; clearTimeout(fin); fin = setTimeout(stop, 660); try { env.log('MIX A', '思考光暈收起（' + why + '）'); } catch (e) {} }

  /* ---------- 什麼時候亮（12/22 Richard：思考中就亮、思考完就收，不要來回好幾次） ----------
     正式版是「事件一來就開、一來就關」：你講到一半稍微停頓，系統就先搶著想（還沒確認你講完）→ 亮；你接著講，搶先的作廢 → 滅。
     一句話停幾次就閃幾次；兩句合成一題重想時也會滅了又亮。
     這裡不聽那些事件，改看回合的真實狀態，一題只亮一次：
     亮＝確認你講完了（不是搶先的回合）而且老師還沒開口。
     收＝第一張圖出來，或老師開始講（只是先說「等一下」就繼續亮著等圖），或回合真的停了 0.6 秒以上。 */
  let doneT = null, idle0 = 0, on0 = 0;
  const lit = () => !!raf && !off;
  function tick() {
    if (window.__mixWait !== noop) window.__mixWait = noop;   /* 舊的開關事件一律不理 */
    const now = performance.now(), L = window.__triLive, T = L && L.readyState < 2 ? L.turn : null;
    const run = !!T && !T.over && !T.cut && T !== doneT, talk = run && T.firstAudio && !(T.lat && T.lat.ack);
    if (!lit()) { if (run && !talk && !T.spec && !T.firstAudio && /學生|打字/.test(T.why || '') && !env.off()) { on0 = now; idle0 = 0; show(); } return; }
    if (talk) { doneT = T; hide('老師開口'); return; }
    if (now - on0 > 45000) { doneT = T; hide('太久'); return; }
    if (run) idle0 = 0; else if (!idle0) idle0 = now; else if (now - idle0 > 600) hide('回合停了');
  }
  const noop = () => {};
  setInterval(tick, 100);
  const me = {
    start() {},
    end() { const L = window.__triLive; doneT = (L && L.turn) || null; hide('第一張圖出來'); },   /* 只剩第一格上畫板會叫到這裡 */
    on: lit
  };
  return me;
};
