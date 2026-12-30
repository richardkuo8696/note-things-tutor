
/* 液態玻璃（12/30 Richard：要像蘋果的 Liquid Glass，真的會折射、連貫的水滴感；功能和位置都不變，只換材質）。
   做法：按鍵本身的底變透明，正後方一張 WebGL 小畫布把它畫成一滴玻璃：用距離場算形狀，靠邊的地方照司乃耳定律（折射率 1.5）把底下的東西彎進來，
   紅綠藍彎的角度差一點點（色散），邊緣一道細亮邊。形狀用平滑聯集，靠近會像水滴一樣黏在一起，分開時拉出頸子。
   這支管學習頁那排鍵（底下是聲音線）；筆記的上下工具列在 edge-veil.js（底下是紙和筆跡），用同一段光學（window.__ntOpt）。
   規則：
   1. 省只能省看不到的地方。解析度、折射、亮邊、色散一律不降（第一次為了快降了解析度，他馬上看出邊緣變粗）。
   2. 沒有東西在動就一格都不畫。線重畫時才跟著畫；按鍵的位置只在會動的那一小段時間才量。
   3. 不彈跳（臨界阻尼），沒有掃過去的光。
   4. 沒有 WebGL2、被系統收走、或 nt_glass=0：html 不會有 lqOn，按鍵就是原本的樣子。
   取底下的線：line-ui.js 在挖掉按鍵那一塊之前，把畫布交給 __ntLq.line()。 */
(() => {
  'use strict';
  /* 光學：b＝斜面多寬、t＝玻璃多厚。u＝離邊多近（1 是最邊）；回傳往外取樣的距離 */
  const OPT = `
    float rb(vec2 q,vec4 r,float k){vec2 d=abs(q-r.xy)-r.zw+k;return min(max(d.x,d.y),0.)+length(max(d,0.))-k;}
    float bend(float u,float b,float t){float y=pow(max(1.-u*u*u*u,1e-4),.25),h=atan(min(u*u*u/(y*y*y),9.));return (y*b*.55+t)*tan(h-asin(sin(h)/1.5));}
    /* 一個在左上的光，兩側各接到一道；d＝離邊的距離（裡面是負的） */
    float shine(vec2 g){float n=dot(g,vec2(-.5524,-.8336));return pow(max(n,0.),1.6)+.62*pow(max(-n,0.),2.2)+.10;}`;
  window.__ntOpt = OPT;
  const H = document.documentElement, off = (() => { try { return localStorage.getItem('nt_glass') === '0' || localStorage.getItem('nt_dev_line') === '0' || localStorage.getItem('nt_dev_ui2') === '0'; } catch (e) { return false; } })();
  if (off || window.LINE_PAGE === 'phone') return;
  /* 會折射的玻璃真的順不順：每畫一格記一下隔多久。這台跟不上就改用下面那種靜態玻璃（邊緣一樣細，只是不折射），隔天再試一次。
     量的是「正常那一格的兩倍以上」或「每秒不到 25 格」，所以 iPad 開省電模式（整台鎖 30 格）不會被誤判。設定 › 進階看得到數字；nt_lqS=0 不自動切換 */
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } }, pace = { d: [], t: 0, cheap: +(LS.get('nt_lqS') || 0) > Date.now(), off: null };
  window.__ntPace = Object.assign(pace, { tick() {
    const t = performance.now(), d = t - pace.t; pace.t = t; if (d > 120 || d < 3) return; pace.d.push(d); if (pace.d.length < 120) return;
    const s = pace.d.slice().sort((a, b) => a - b), mid = s[60], best = s[12], fps = Math.round(1000 * s.length / s.reduce((a, b) => a + b, 0)), late = Math.round(s.filter(v => v > mid * 1.8).length / 1.2); pace.d = [];
    LS.set('nt_pace_' + window.LINE_PAGE, fps + ',' + late); if (!pace.cheap && LS.get('nt_lqS') !== '0' && (mid > best * 1.8 && mid > 24 || mid > 40)) { if (++pace.bad < 2) return; pace.cheap = true; LS.set('nt_lqS', Date.now() + 864e5); pace.off && pace.off(); } else pace.bad = 0;
  }, bad: 0 });
  /* 底下是一般網頁元素、沒有東西可以折射的鍵（檔案頁、面板裡、切換列在學習頁時）：同一種玻璃的靜態版。
     只有光：左上一道亮、右下一道淡的亮、內側一圈很淡的暗、外面一圈極細的邊和散開的影子。沒有即時模糊，不花電。
     位置、大小、圓角都不動；--lqS 是鍵，--lqB 是工具列和面板 */
  { const st = document.createElement('style'), Z = ':not(#_#_#_#_#_#_)', K = 'html.gd' + Z, D = 'html.gd.gdK' + Z;
    const lite = (a, b, c, e, f) => `inset 1.2px 1.2px .8px -.4px rgba(255,255,255,${a}),inset -1.2px -1.2px .8px -.4px rgba(255,255,255,${b}),inset 0 -7px 10px -8px rgba(40,30,12,${c}),0 0 0 .75px rgba(40,30,12,${e}),${f}`;
    const S = { learn: ['#lnMo', '#lnRc', '#lnTip', '.lnPill.w', '#solveBar#solveBar button:not([data-k=next])', '#cvBar button', '#mxKb', '#mxMicP', '#lnEnd', '#nttBtn:not(.on)', 'body.u2home #inkBar button[data-t=add]'], notes: ['#ntFiles .nfBtn:not(.pri)', '#ntFiles .nfMini:not(.ico)'], shell: [] }[window.LINE_PAGE] || [];
    const M = { learn: ['.lnPill:not(.w)', '#nttBtn.on'], notes: ['#ntFiles .nfBtn.pri'], shell: [] }[window.LINE_PAGE] || [];
    const B = { learn: ['#lnMenu', 'body:not(.u2home) #inkBar', '#settings', '#clov'], notes: ['#nqMoreM', '#lnPgM', 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)', '#nqPg .menu', 'main > nav[aria-label="工具列"]', 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])'], shell: ['#nav'] }[window.LINE_PAGE] || [];
    const T = { learn: [], notes: ['#lnBead'], shell: ['#nav #segi'] }[window.LINE_PAGE] || [];
    const all = (P, l) => l.map(q => P + ' ' + q).join();
    st.textContent = `html.gd${Z}{--lqS:${lite(1, .85, .10, .11, '0 1px 2px rgba(40,30,12,.05),0 9px 20px -9px rgba(40,30,12,.26)')};--lqB:${lite(1, .9, .09, .10, '0 14px 34px -16px rgba(40,30,12,.34)')};--lqF:linear-gradient(180deg,rgba(255,255,255,.94),rgba(255,255,255,.62))}
      html.gd.gdK${Z}{--lqS:inset 1.2px 1.2px .8px -.4px rgba(255,255,255,.44),inset -1.2px -1.2px .8px -.4px rgba(255,255,255,.24),inset 0 10px 14px -12px rgba(255,255,255,.12),0 0 0 .75px rgba(0,0,0,.4),0 10px 22px -10px rgba(0,0,0,.7);--lqB:inset 1.2px 1.2px .8px -.4px rgba(255,255,255,.38),inset -1.2px -1.2px .8px -.4px rgba(255,255,255,.2),0 0 0 .75px rgba(0,0,0,.4),0 18px 40px -18px rgba(0,0,0,.85);--lqF:linear-gradient(180deg,rgba(255,255,255,.115),rgba(255,255,255,.05))}
      html.gd[data-lk=paper]${Z}{--lqF:linear-gradient(180deg,rgba(255,252,242,.95),rgba(255,248,228,.62))}`
      + (S.length ? all(K, S) + '{background:var(--lqF)!important;box-shadow:var(--lqS)!important;border-color:transparent!important}' : '')
      + (M.length ? all(K, M) + `{box-shadow:inset 1.2px 1.2px .8px -.4px rgba(255,255,255,.55),inset -1.2px -1.2px .8px -.4px rgba(255,255,255,.3),0 9px 20px -9px rgba(40,30,12,.42)!important}` : '')
      + (B.length ? all(K, B) + '{box-shadow:var(--lqB)!important}' : '')
      + (T.length ? all(K, T) + '{background:var(--lqT)!important;box-shadow:var(--lqS)!important}html.gd' + Z + '{--lqT:linear-gradient(180deg,color-mix(in srgb,var(--gdLn) 9%,rgba(255,255,255,.9)),color-mix(in srgb,var(--gdLn) 17%,rgba(255,255,255,.55)))}html.gd.gdK' + Z + '{--lqT:linear-gradient(180deg,color-mix(in srgb,var(--gdLn) 30%,transparent),color-mix(in srgb,var(--gdLn) 15%,transparent))}' : '');
    document.head.appendChild(st); }
  /* 「⋯」選單：打開的當下把底下那塊（筆記紙，或學習頁的線）拍一張，邊緣折射、中間糊掉，墊在選單的底上。
     只拍一次，開著的時候不花電；選單的位置、大小、內容、動畫都是原本的。捲得動的長選單不墊 */
  { const Q = { learn: [['#lnMenu', e => H.classList.contains('lnM')]], notes: [['#nqMoreM', e => e.classList.contains('on')], ['#lnPgM', e => H.classList.contains('lnO')]] }[window.LINE_PAGE] || [], M = 24; let G = null, dead = false;
    const VS = '#version 300 es\nin vec2 a;out vec2 p;uniform vec2 z;void main(){p=vec2(a.x*.5+.5,.5-a.y*.5)*z;gl_Position=vec4(a,0.,1.);}', FS = `#version 300 es
      precision highp float;in vec2 p;out vec4 o;uniform sampler2D T;uniform vec2 z;uniform float rr,dark;${OPT}
      vec4 k(vec2 q,float l){return textureLod(T,(q+${M}.)/(z+${2 * M}.),l);}
      void main(){vec4 R=vec4(z*.5,z*.5);float d=rb(p,R,rr);vec2 e=vec2(.6,0.),g=vec2(rb(p+e.xy,R,rr)-rb(p-e.xy,R,rr),rb(p+e.yx,R,rr)-rb(p-e.yx,R,rr));g=length(g)>1e-4?normalize(g):vec2(0.);
        float b=22.,u=1.-clamp(-d/b,0.,1.),m=bend(u,b,20.),l=mix(3.6,.3,smoothstep(.1,.85,u));vec4 c=k(p,l);if(m>.4){vec4 x=k(p-g*m*.94,l),y=k(p-g*m,l),w=k(p-g*m*1.06,l);c=vec4(x.r,y.g,w.b,max(max(x.a,y.a),w.a));}
        o=c*mix(mix(.17,.22,dark),mix(.62,.55,dark),smoothstep(.15,.95,u));}`;
    const boot = () => { const c = document.createElement('canvas'), g = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: false, powerPreference: 'low-power' }); if (!g) return null; const P = g.createProgram(); for (const [t, x] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const h = g.createShader(t); g.shaderSource(h, x); g.compileShader(h); g.attachShader(P, h); }
      g.bindAttribLocation(P, 0, 'a'); g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) { console.warn('玻璃選單', g.getProgramInfoLog(P)); return null; } g.useProgram(P); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
      g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); return { c, g, u: k => g.getUniformLocation(P, k) }; };
    const lay = (el, on) => {
      if (dead || pace.cheap || !on(el) || !H.classList.contains('gd')) return; const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h || el.scrollHeight > el.clientHeight + 1) return; G = G || boot(); if (!G || G.g.isContextLost()) { dead = !G; G = null; return; }
      const x = el.offsetLeft, y = el.offsetTop, s = document.createElement('canvas'); s.width = w + 2 * M; s.height = h + 2 * M; const q = s.getContext('2d'); q.translate(M - x, M - y); if (window.LINE_PAGE === 'learn') { const L = window.__ntLq && window.__ntLq.src; if (!L) return; q.drawImage(L[0], 0, L[1], L[0].width / L[2], L[0].height / L[2]); } else if (!(window.__ntVeil && window.__ntVeil.grab && window.__ntVeil.grab(q, y - M, h + 2 * M))) return;
      const { c, g, u } = G, d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(w * d); c.height = Math.round(h * d); g.viewport(0, 0, c.width, c.height); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, s); g.generateMipmap(g.TEXTURE_2D); g.uniform2f(u('z'), w, h); g.uniform1f(u('rr'), Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2)); g.uniform1f(u('dark'), H.classList.contains('gdK') ? 1 : 0); g.drawArrays(g.TRIANGLES, 0, 3);
      let v = el.__lq; if (!v) { v = el.__lq = document.createElement('canvas'); v.setAttribute('aria-hidden', 'true'); v.dataset.moGhost = v.dataset.nqGhost = '1'; } const fresh = !v.isConnected || !v.__on; v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0); const cs = getComputedStyle(el); v.style.cssText = `position:absolute;left:${-parseFloat(cs.borderLeftWidth) || 0}px;top:${-parseFloat(cs.borderTopWidth) || 0}px;width:${w}px;height:${h}px;max-width:none;margin:0;z-index:-1;pointer-events:none;border-radius:inherit;corner-shape:inherit`; if (v.parentElement !== el) el.appendChild(v); v.__on = true; if (fresh && v.animate) v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    };
    const F = () => window.__ntFluid, after = (e, on, n = 0) => setTimeout(() => { if (!on(e)) return; if (n < 12 && F() && F().busy(e)) return after(e, on, n + 1); requestAnimationFrame(() => lay(e, on)); }, n ? 60 : 340);
    /* 第一次開不要卡：手停下來有空時先把畫法備好 */
    const warm = () => { if (F() && F().calm) F().calm(() => { if (!G && !dead && !pace.cheap) { G = boot(); if (G) { G.c.width = G.c.height = 8; G.g.drawArrays(G.g.TRIANGLES, 0, 3); G.g.flush(); } else dead = true; } }); }; setTimeout(warm, 3500);
    for (const [sel, on] of Q) { let was = false, el = null; const see = () => { const e = document.querySelector(sel); if (!e) return; if (e !== el) { el = e; new MutationObserver(see).observe(e, { attributes: true, attributeFilter: ['class'], childList: true }); } const o = on(e); if (!o) { if (was && e.__lq) e.__lq.__on = false; was = false; return; } if (was && e.__lq && e.__lq.isConnected) return; was = true; after(e, on); };
      new MutationObserver(see).observe(H, { attributes: true, attributeFilter: ['class'] }); addEventListener('click', () => requestAnimationFrame(see)); }
  }
  if (window.LINE_PAGE !== 'learn') return;
  const N = 4, $ = i => document.getElementById(i), now = () => performance.now(), mix = (a, b, t) => a + (b - a) * t, RM = matchMedia('(prefers-reduced-motion:reduce)');
  /* 一組＝會互相黏的；第一顆是主鍵（有顏色） */
  const SET = [['vbtn', 'mxKb', 'mxMicP', '+'], ['nttBtn', 'lnEnd']], IDS = ['vbtn', 'mxKb', 'mxMicP', 'nttBtn', 'lnEnd'];
  const get = i => i === '+' ? document.querySelector('body.u2home #inkBar button[data-t=add]') : $(i);
  const VS = `#version 300 es
    in vec2 a;uniform vec4 box;uniform vec2 v;out vec2 p;void main(){p=box.xy+a*box.zw;gl_Position=vec4(p.x/v.x*2.-1.,1.-p.y/v.y*2.,0.,1.);}`;
  const FS = `#version 300 es
    precision highp float;in vec2 p;out vec4 o;uniform sampler2D T;uniform vec2 v;uniform float dpr,K,dark,on;uniform int n;uniform vec4 R[${N}];uniform float Q[${N}],A[${N}],P[${N}];uniform vec3 pri,tint;uniform vec4 glow;${OPT}
    float map(vec2 q){float d=rb(q,R[0],Q[0]);for(int i=1;i<n;i++){float e=rb(q,R[i],Q[i]),h=max(K-abs(d-e),0.)/max(K,.001);d=min(d,e)-h*h*K*.25;}return d;}
    vec4 take(vec2 q,float l){return textureLod(T,q/v,l);}
    void main(){float d=map(p),s=map(p-vec2(0.,6.));
      /* 每一點看自己最靠近哪一顆：那一顆的深淺、顏色 */
      float w=0.,al=0.,pr=0.;for(int i=0;i<n;i++){float k=exp(-(rb(p,R[i],Q[i])+R[i].w)*.13);w+=k;al+=k*A[i];pr+=k*P[i];}al/=max(w,1e-5);pr=smoothstep(.2,.8,pr/max(w,1e-5));
      float sh=mix(.15,.5,dark)*(.72*exp(-pow(max(s,0.)/17.,2.)*2.2)+.28*exp(-max(d,0.)/2.2)),cv=clamp(.5-d*dpr,0.,1.);
      if(cv<=0.){o=vec4(0.,0.,0.,sh*al*(1.-smoothstep(26.,34.,d)));return;}
      vec2 e=vec2(.6,0.),g=vec2(map(p+e.xy)-map(p-e.xy),map(p+e.yx)-map(p-e.yx));g=length(g)>1e-4?normalize(g):vec2(0.);
      float b=19.,x=clamp(-d/b,0.,1.),u=1.-x,m=bend(u,b,17.),l=mix(2.6,.2,smoothstep(.1,.8,u));
      vec4 c;if(m>.4){vec4 r=take(p-g*m*.93,l),q=take(p-g*m,l),z=take(p-g*m*1.07,l);c=vec4(r.r,q.g,z.b,max(max(r.a,q.a),z.a));}else c=take(p,l);
      c*=mix(.22,1.,smoothstep(.5,.95,u));   /* 中間的線淡掉，字才讀得到；彎進來的線留在邊上 */ float L=u*u*u*u,hi=shine(g),t=mix(mix(.80,.30,smoothstep(.1,.8,u)),mix(.78,.38,smoothstep(.1,.8,u)),dark);vec3 k=tint;
      k=mix(k,pri*(mix(1.10,.88,smoothstep(-24.,24.,p.y-R[0].y))+.10*L),pr);t=mix(t,mix(.88,.74,L),pr);
      vec3 col=c.rgb*(1.-t)+k*t;float a=c.a*(1.-t)+t;
      /* 邊：先一圈極細的暗，再一道亮，兩個疊起來才像有厚度 */
      float ed=(1.-dark*.6)*.17*exp(-pow((d+.2)/.8,2.))*(1.-.6*hi)+.07*L*(1.-hi);col*=1.-ed;a+=ed*(1.-a);
      float r=smoothstep(-1.55,-.35,d)*hi*mix(.82,.62,dark)+exp(d/3.2)*hi*mix(.10,.08,dark)+glow.w*exp(-dot(p-glow.xy,p-glow.xy)/3600.)*mix(.34,.24,dark);r=clamp(r,0.,1.);
      col=col*(1.-r)+r;a=a*(1.-r)+r;o=vec4(min(col,vec3(a)),a)*cv+vec4(0.,0.,0.,sh)*(1.-cv)*(1.-a*cv);o*=al;}`;
  let cv, gl, P, U = {}, tex, tmp = document.createElement('canvas'), tx = tmp.getContext('2d'), W = 0, V = 0, Y0 = 0, dpr = 1, raf = 0, watch = 0, G = SET.map(() => ({ k: 0, b: [] })), last = 0, src = false, clear = true, glow = [0, 0, 0, 0], press = null, C = null, quietN = 0;
  function boot() {
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) return false;
    P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { console.warn('玻璃', gl.getShaderInfoLog(h)); return false; } gl.attachShader(P, h); }
    gl.bindAttribLocation(P, 0, 'a'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false; gl.useProgram(P); U = {}; for (const k of ['box', 'v', 'T', 'dpr', 'K', 'dark', 'n', 'R', 'Q', 'A', 'P', 'pri', 'tint', 'glow']) U[k] = gl.getUniformLocation(P, k);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(U.T, 0); W = 0; return true;
  }
  const hex = s => { s = (s || '').trim(); if (/^#\w{6}/.test(s)) return [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16) / 255); return (s.match(/[\d.]+/g) || [160, 120, 50]).slice(0, 3).map(v => v / 255); };
  /* 顏色跟著外觀：主鍵用那種外觀的主色（紙本是朱紅印章），字的深淺看主色多亮 */
  function tone() { const s = getComputedStyle(H), dk = H.classList.contains('gdK') ? 1 : 0, look = H.dataset.lk || ''; let p = look === 'paper' ? hex('#b8452f') : look ? hex(s.getPropertyValue('--gdLn')) : dk ? hex('#d9b873') : hex('#b98d3c'); const lu = p[0] * .3 + p[1] * .59 + p[2] * .11; H.style.setProperty('--lqOn', lu > .64 ? '#1c1710' : '#ffffff'); H.style.setProperty('--lqP', `rgb(${p.map(v => Math.round(v * 255))})`); const pn = hex(s.getPropertyValue('--gdP').replace(/^.*(#\w{6}).*$/, '$1')); C = { key: H.className + look, dk, pri: p, tint: dk ? pn.map(v => v * .8 + .05) : pn.map(v => mix(v, 1, .7)), ink: hex(dk ? '#e9e3d6' : '#26231d') }; }
  /* 量按鍵：只有會動的那一小段時間才量 */
  function read(dt) {
    let mv = false, lo = 1e9; const vh = innerHeight; SET.forEach((ids, gi) => { const b = []; for (const id of ids) { const e = get(id); if (!e || !e.offsetWidth) continue; const r = e.getBoundingClientRect(); if (r.bottom < vh - 230 || r.top > vh || r.width > 420) continue; let o = 1; for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden') { o = 0; break; } o *= +c.opacity; } if (o < .02) continue;
        const main = id === 'vbtn' ? 1 : (id === 'nttBtn' && e.classList.contains('on')) || (id === 'mxMicP' && document.body.classList.contains('mxMicPaused')) ? 1 : 0; b.push({ id, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width / 2 - (id === 'vbtn' ? 0 : 0), h: r.height / 2, o, main }); lo = Math.min(lo, r.top); }
      const g = G[gi], sp = b.reduce((s, q) => { const z = g.b.find(k => k.id === q.id); return s + (z ? Math.abs(z.x - q.x) + Math.abs(z.w - q.w) + Math.abs(z.y - q.y) + Math.abs(z.o - q.o) * 20 : 6); }, Math.abs(b.length - g.b.length) * 6); g.b = b; g.mv = sp > .25; if (g.mv) mv = true; });
    return [mv, lo];
  }
  function size(lo) { const y = Math.max(0, Math.floor(Math.min(lo - 40, innerHeight - 110))), w = innerWidth, h = innerHeight - y, d = Math.min(2, devicePixelRatio || 1); if (w === W && h === V && d === dpr && y === Y0) return; W = w; V = h; dpr = d; Y0 = y; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.cssText = `position:fixed;left:0;top:${y}px;width:${w}px;height:${h}px;z-index:5;pointer-events:none`; src = false; }
  function draw() {
    if (!C || C.key !== H.className + (H.dataset.lk || '')) tone(); const show = G.some(g => g.b.length); if (!show && clear) return; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); clear = !show; if (!show) return;
    if (!src) { tmp.width = W; tmp.height = V; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tmp); gl.generateMipmap(gl.TEXTURE_2D); src = true; window.__ntLq.want && window.__ntLq.want(); }
    gl.uniform2f(U.v, W, V); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.dark, C.dk); gl.uniform3fv(U.pri, C.pri); gl.uniform3fv(U.tint, C.tint); gl.uniform4f(U.glow, glow[0], glow[1] - Y0, 0, glow[3]);
    for (const g of G) { const b = g.b.slice(0, N); if (!b.length) continue; const R = new Float32Array(N * 4), Q = new Float32Array(N), A = new Float32Array(N), M = new Float32Array(N); let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; b.forEach((q, i) => { const f = press && press.id === q.id ? press.v * 2.6 : 0, w = q.w + f, h = q.h + f; R.set([q.x, q.y - Y0, w, h], i * 4); Q[i] = Math.min(w, h); A[i] = q.o; M[i] = q.main; x0 = Math.min(x0, q.x - w); x1 = Math.max(x1, q.x + w); y0 = Math.min(y0, q.y - Y0 - h); y1 = Math.max(y1, q.y - Y0 + h); });
      gl.uniform1i(U.n, b.length); gl.uniform4fv(U.R, R); gl.uniform1fv(U.Q, Q); gl.uniform1fv(U.A, A); gl.uniform1fv(U.P, M); gl.uniform1f(U.K, g.k); const box = (l, t, r, z) => { gl.uniform4f(U.box, l, t, r - l, z - t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      if (g.k > 1) box(x0 - 36, y0 - 36, x1 + 36, y1 + 40); else { const xs = b.map(q => [q.x - q.w, q.x + q.w]).sort((a, c) => a[0] - c[0]); let c = x0 - 36; xs.forEach((q, i) => { const e = i < xs.length - 1 ? Math.min(q[1] + 36, (q[1] + xs[i + 1][0]) / 2) : x1 + 36; box(Math.max(c, q[0] - 36), y0 - 36, e, y1 + 40); c = e; }); } }   /* 分開的時候各畫各的，中間空白不算 */
    if (!H.classList.contains('lqOn')) H.classList.add('lqOn');
  }
  /* 看著筆記或檔案頁時學習頁是藏著的，一格都不畫；換回來那一刻再量一次 */
  const seen = () => { try { return parent === window || parent.document.body.matches('.L,.S') || !parent.document.body.matches('.N,.Q'); } catch (e) { return true; } };
  function step(t) {
    raf = 0; if (!seen()) { watch = 0; return; }
    /* 橫拿並排：這些鍵在一條有底的橫列裡，畫布在它底下看不到，用靜態玻璃 */
    if (document.body.classList.contains('v15m')) { watch = 0; if (H.classList.contains('lqOn')) { H.classList.remove('lqOn'); if (gl && !gl.isContextLost()) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } clear = true; } return; } if (window.__ntPace.cheap || document.hidden || !gl || gl.isContextLost()) return; const dt = Math.min(50, t - last || 16); last = t; let go = false;
    if (t < watch) { const [mv, lo] = read(dt); if (lo < 1e9) size(lo); if (mv) watch = Math.max(watch, t + 180); go = true; }
    for (const g of G) { const a = g.mv && t < watch && !RM.matches ? 66 : 0, k = g.k; g.k = mix(k, a, 1 - Math.exp(-dt / (a > k ? 70 : 190))); if (Math.abs(g.k - a) < .4) g.k = a; else go = true; }
    if (press) { const a = press.on ? 1 : 0; press.v = mix(press.v, a, 1 - Math.exp(-dt / 70)); glow[3] = press.v; if (Math.abs(press.v - a) < .01) { press.v = a; if (!a) press = null, glow[3] = 0; } else go = true; }
    draw(); if (go) { window.__ntPace.tick(); kick(); }
  }
  const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(step); }, look = (ms = 700) => { watch = Math.max(watch, now() + ms); kick(); };
  window.__ntLq = {
    /* line-ui.js 每畫完一格就交過來：q＝那張畫布最上面在畫面的哪裡 */
    src: null, line(c, q, d) { this.src = [c, q, d]; if (window.__ntPace.cheap || !gl || !W || gl.isContextLost()) return; if (tmp.width !== W || tmp.height !== V) { tmp.width = W; tmp.height = V; } else tx.clearRect(0, 0, W, V); const h = c.height / d; tx.drawImage(c, 0, 0, c.width, c.height, 0, q - Y0, c.width / d, h); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tmp); gl.generateMipmap(gl.TEXTURE_2D); src = true; if (!raf) raf = requestAnimationFrame(step); },
    look, get st() { return { G, W, V, Y0, on: H.classList.contains('lqOn'), raf: !!raf }; }, frames: 0
  };
  const S = ['#mxKb', '#mxMicP', '#nttBtn', 'body:not(.v15m) #lnEnd', 'body.u2home #inkBar button[data-t=add]'], X = 'html.lqOn:not(#_#_#_#_#_#_#_#_)', Y = 'html.gd:not(.lqOn):not(#_#_#_#_#_#_#_#_)', st = document.createElement('style');
  st.textContent = `${S.map(s => X + ' ' + s).join()}{background:none!important;box-shadow:none!important;border-color:transparent!important}
  ${X} #vbtn{background:none!important;box-shadow:none!important;outline:0!important}
  ${X} #vbtn svg{stroke:var(--lqOn)!important}${X} #vbtn .v15wv i,${X} #vbtn .bar{background:var(--lqOn)!important}${X} #vbtn>.lnGl{color:var(--lqOn)!important}
  ${Y} #vbtn{background:linear-gradient(180deg,color-mix(in srgb,var(--lqP) 86%,#fff),var(--lqP) 48%,color-mix(in srgb,var(--lqP) 86%,#000))!important;box-shadow:inset 1.2px 1.2px .8px -.4px rgba(255,255,255,.6),inset -1.2px -1.2px .8px -.4px rgba(255,255,255,.34),0 8px 18px -8px rgba(40,30,12,.45)!important;outline:0!important}
  ${Y} #vbtn svg{stroke:var(--lqOn)!important}${Y} #vbtn .v15wv i,${Y} #vbtn .bar{background:var(--lqOn)!important}${Y} #vbtn>.lnGl{color:var(--lqOn)!important}
  ${X} body.mxMicPaused #mxMicP,${X} #nttBtn.on{color:var(--lqOn)!important}${X} body.mxMicPaused #mxMicP svg{stroke:currentColor!important}
  ${X} body[data-ux=idle] #vbtn .uxR{opacity:0!important}`;
  const quit = () => { H.classList.remove('lqOn'); cv && (cv.style.display = 'none'); }; window.__ntPace.off = quit;
  function start() {
    if (!$('vbtn')) return void setTimeout(start, 200); document.head.appendChild(st); tone(); new MutationObserver(() => { if (C.key !== H.className + (H.dataset.lk || '')) tone(); }).observe(H, { attributes: true, attributeFilter: ['class', 'data-lk'] }); if (window.__ntPace.cheap) return;
    cv = document.createElement('canvas'); cv.id = 'lqG'; cv.setAttribute('aria-hidden', 'true'); cv.dataset.moGhost = cv.dataset.nqGhost = '1'; if (!boot()) return; document.body.appendChild(cv);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); H.classList.remove('lqOn'); clear = true; }); cv.addEventListener('webglcontextrestored', () => { if (boot()) look(); });
    const hit = e => e.target.closest && e.target.closest('#vbtn,#mxKb,#mxMicP,#nttBtn,#lnEnd,#inkBar button[data-t=add]');
    addEventListener('pointerdown', e => { const h = hit(e); if (h) { press = { id: h.id || '+', v: press ? press.v : 0, on: true }; glow = [e.clientX, e.clientY, 0, 0]; } look(h ? 900 : 500); }, { capture: true, passive: true });
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (press) press.on = false; look(700); }, { capture: true, passive: true });
    for (const k of ['transitionrun', 'transitionend']) document.addEventListener(k, e => { if (hit(e) && !e.target.closest('.v15wv,.uxR,.lnGl')) look(k === 'transitionrun' ? 700 : 200); }, { capture: true, passive: true });
    const mo = new MutationObserver(() => look(500)); mo.observe(H, { attributes: true, attributeFilter: ['class', 'data-lk'] }); mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-ux'] }); addEventListener('resize', () => look(600)); document.addEventListener('visibilitychange', () => look(400)); try { if (parent !== window) { let o = seen(); new MutationObserver(() => { const v = seen(); if (v && !o) look(600); o = v; }).observe(parent.document.body, { attributes: true, attributeFilter: ['class'] }); } } catch (e) {} look(2500);
  }
  start();
})();

