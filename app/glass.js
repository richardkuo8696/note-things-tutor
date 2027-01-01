/* 液態玻璃（12/30 Richard：要像蘋果的 Liquid Glass，真的會折射、連貫的水滴感；功能和位置都不變，只換材質）。
   做法：按鍵本身的底變透明，正後方一張 WebGL 小畫布把它畫成一滴玻璃：用距離場算形狀，靠邊的地方照司乃耳定律（折射率 1.5）把底下的東西彎進來，
   紅綠藍彎的角度差一點點（色散），邊緣一道細亮邊。
   每顆鍵各自獨立成形，任何時候都不黏在一起（12/30 22:10 Richard：連起來有 bug，讓他們分開顯示）。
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
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  /* 以前判定跟不上、換成靜態玻璃的裝置：玻璃的程式一改就不算數，重新量（1/1 Richard：平板看不到液態玻璃。效能改好了還照舊的判定等 24 小時）。GEN 由 build.py 照玻璃程式的內容算 */
  const GEN = '@@GEN@@'; if (LS.get('nt_lqV') !== GEN) { if (LS.get('nt_lqS') !== '0') try { localStorage.removeItem('nt_lqS'); } catch (e) {} LS.set('nt_lqV', GEN); }
  const pace = { d: [], t: 0, cheap: +(LS.get('nt_lqS') || 0) > Date.now(), off: null };
  window.__ntPace = Object.assign(pace, { tick() {
    const t = performance.now(), d = t - pace.t; pace.t = t; if (d > (pace.w ? 500 : 120) || d < 3) return; pace.d.push(d); if (pace.d.length < 120) return;
    const s = pace.d.slice().sort((a, b) => a - b), mid = s[60], best = s[12], fps = Math.round(1000 * s.length / s.reduce((a, b) => a + b, 0)), late = Math.round(s.filter(v => v > mid * 1.8).length / 1.2); pace.d = [];
    LS.set('nt_pace_' + (window.LINE_PAGE === 'notes' ? 'notes2' : window.LINE_PAGE), fps + ',' + late); if (!pace.cheap && !(window.__ntLens && window.__ntLens.bars()) && LS.get('nt_lqS') !== '0' && (mid > best * 1.8 && mid > 24 || mid > 40)) { if (++pace.bad < 2) return; pace.cheap = true; LS.set('nt_lqS', Date.now() + 864e5); pace.off && pace.off(); } else pace.bad = 0;
  }, bad: 0, w: 0, r: 0,
  /* 筆記頁：紙在動的時候盯著瀏覽器每一格。1/1：以前只在 edge-veil.js 畫玻璃時才記，電腦從 12/30 起改用 lens.js，那段不會跑，設定裡的數字一直停在舊的；
     而且滑鼠滾輪一格一格轉，紙沒動的空檔也被算成慢。電腦只記數字，不因此換玻璃 */
  watch() { const go = () => { pace.tick(); pace.r = performance.now() < pace.w ? requestAnimationFrame(go) : 0; if (!pace.r) pace.w = 0; }; pace.w = performance.now() + 160; if (!pace.r) { pace.t = performance.now(); pace.r = requestAnimationFrame(go); } } });
  /* 底下是一般網頁元素、沒有東西可以折射的鍵（檔案頁、面板裡、切換列在學習頁時）：同一種玻璃的靜態版。
     只有光：左上一道亮、右下一道淡的亮、內側一圈很淡的暗、外面一圈極細的邊和散開的影子。沒有即時模糊，不花電。
     位置、大小、圓角都不動；--lqS 是鍵，--lqB 是工具列和面板 */
  { const st = document.createElement('style'), Z = ':not(#_#_#_#_#_#_)', K = 'html.gd' + Z, D = 'html.gd.gdK' + Z;
    const lite = (a, b, c, e, f) => `inset 1.2px 1.2px .8px -.4px rgba(255,255,255,${a}),inset -1.2px -1.2px .8px -.4px rgba(255,255,255,${b}),inset 0 -7px 10px -8px rgba(40,30,12,${c}),0 0 0 .75px rgba(40,30,12,${e}),${f}`;
    const S = { learn: ['#lnMo', '#lnRc', '#lnTip', '.lnPill.w', '#solveBar#solveBar button:not([data-k=next])', '#cvBar button', '#mxKb', '#mxMicP', '#lnEnd', '#nttBtn:not(.on)', 'body.u2home #inkBar button[data-t=add]'], notes: ['#ntFiles .nfBtn:not(.pri)', '#ntFiles .nfMini:not(.ico)'], shell: [] }[window.LINE_PAGE] || [];
    const M = { learn: ['.lnPill:not(.w)', '#nttBtn.on'], notes: ['#ntFiles .nfBtn.pri'], shell: [] }[window.LINE_PAGE] || [];
    const B = { learn: ['#lnMenu', 'body:not(.u2home) #inkBar', '#settings', '#clov'], notes: ['#nqMoreM', '#lnPgM', 'aside[class*="_sheet_"]', '#nqPg .menu', 'main > nav[aria-label="工具列"]', 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])'], shell: ['#nav'] }[window.LINE_PAGE] || [];
    const T = { learn: [], notes: ['#lnBead'], shell: ['#nav #segi'] }[window.LINE_PAGE] || [];
    const all = (P, l) => l.map(q => P + ' ' + q).join();
    st.textContent = `html.gd${Z}{--lqS:${lite(1, .85, .10, .11, '0 1px 2px rgba(40,30,12,.05),0 9px 20px -9px rgba(40,30,12,.26)')};--lqB:${lite(1, .9, .09, .10, '0 14px 34px -16px rgba(40,30,12,.34)')};--lqF:none}
      html.gd.gdK${Z}{--lqS:inset 1.2px 1.2px .8px -.4px rgba(255,255,255,.24),inset -1.2px -1.2px .8px -.4px rgba(255,255,255,.1),0 0 0 .75px rgba(0,0,0,.4),0 10px 22px -10px rgba(0,0,0,.7);--lqB:inset 1.2px 1.2px .8px -.4px rgba(255,255,255,.22),inset -1.2px -1.2px .8px -.4px rgba(255,255,255,.1),0 0 0 .75px rgba(0,0,0,.4),0 18px 40px -18px rgba(0,0,0,.85);--lqF:none}`
      + (S.length ? all(K, S) + '{background:var(--lqF)!important;box-shadow:var(--lqS)!important;border-color:transparent!important}' : '')
      + (M.length ? all(K, M) + `{box-shadow:inset .8px 1px .7px -.4px rgba(255,255,255,.3),0 9px 20px -9px rgba(40,30,12,.42)!important}` : '')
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
      if (H.classList.contains('lqS') || dead || pace.cheap || !on(el) || !H.classList.contains('gd')) return; const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h || el.scrollHeight > el.clientHeight + 1) return; G = G || boot(); if (!G || G.g.isContextLost()) { dead = !G; G = null; return; }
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
  const $ = i => document.getElementById(i), now = () => performance.now(), mix = (a, b, t) => a + (b - a) * t, RM = matchMedia('(prefers-reduced-motion:reduce)');
  const IDS = ['vbtn', 'mxKb', 'mxMicP', '+', 'nttBtn', 'lnEnd'];
  const get = i => i === '+' ? document.querySelector('body.u2home #inkBar button[data-t=add]') : $(i);
  const VS = `#version 300 es
    in vec2 a;uniform vec4 box;uniform vec2 v;out vec2 p;void main(){p=box.xy+a*box.zw;gl_Position=vec4(p.x/v.x*2.-1.,1.-p.y/v.y*2.,0.,1.);}`;
  const FS = `#version 300 es
    precision highp float;in vec2 p;out vec4 o;uniform sampler2D T;uniform vec2 v;uniform vec3 tv;uniform float dpr,dark,al,ls,Q,pr;uniform vec4 R;uniform vec3 pri;uniform vec4 glow;${OPT}
    float map(vec2 q){return rb(q,R,Q);}
    /* tv＝貼圖從哪裡開始、多寬、多高：只有按鍵附近那一段，外面是空的 */
    vec4 take(vec2 q,float l){vec2 t=vec2(q.x-tv.x,q.y)/tv.yz;return t.x<0.||t.x>1.?vec4(0.):textureLod(T,t,l+ls);}
    /* 主鍵後面那盞燈：柔和的一團光，在中間偏下；z＝換成那顆鍵的比例（膠囊就跟著拉長） */
    float lamp(vec2 q){vec2 z=(q-R.xy)/R.zw-vec2(0.,.62);z.x*=.85;return exp(-dot(z,z)*2.1);}
    void main(){float d=map(p),s=map(p-vec2(0.,6.));
      float sh=mix(.15,.5,dark)*(.72*exp(-pow(max(s,0.)/17.,2.)*2.2)+.28*exp(-max(d,0.)/2.2)),cv=clamp(.5-d*dpr,0.,1.);
      if(cv<=0.){o=vec4(0.,0.,0.,sh*al*(1.-smoothstep(26.,34.,d)));return;}
      vec2 e=vec2(.6,0.),g=vec2(map(p+e.xy)-map(p-e.xy),map(p+e.yx)-map(p-e.yx));g=length(g)>1e-4?normalize(g):vec2(0.);
      float b=19.,x=clamp(-d/b,0.,1.),u=1.-x,m=bend(u,b,17.),l=mix(1.5,.0,smoothstep(.1,.7,u));
      vec4 c;if(m>.4){vec4 r=take(p-g*m*.93,l),q=take(p-g*m,l),z=take(p-g*m*1.07,l);c=vec4(r.r,q.g,z.b,max(max(r.a,q.a),z.a));}else c=take(p,l);
      c*=mix(mix(.42,.7,pr),1.,smoothstep(.3,.8,u));   /* 中間的線淡掉，字才讀得到；彎進來的線留在邊上 */ float L=u*u*u*u,hi=shine(g),t=0.;vec3 k=pri;   /* 沒有顏色的鍵：不墊任何底色，直接透明（12/31 Richard） */
      /* 有色的：玻璃本身只有很淡的一層色，顏色來自後面那盞燈；光經過玻璃，邊上被彎過去，紅綠藍差一點點。
         後面全黑也看得出是玻璃，不是一整片金色（12/30 Richard） */
      vec3 lv=vec3(lamp(p-g*m*.9),lamp(p-g*m),lamp(p-g*m*1.1));t=mix(t,mix(.12+.14*u*u,.08+.09*u*u,dark),pr);
      vec3 col=c.rgb*(1.-t)+k*t;float a=c.a*(1.-t)+t;{vec3 q=lv*pr*mix(.78,.74,dark);float h=q.g;col=col*(1.-h)+mix(pri,pri*1.12+.04,h)*q;a=a*(1.-h)+max(max(q.r,q.g),q.b);}
      /* 邊：先一圈極細的暗，再一道亮，兩個疊起來才像有厚度 */
      float ed=(1.-dark*.6)*.17*exp(-pow((d+.2)/.8,2.))*(1.-.6*hi)+.07*L*(1.-hi)*(1.-.8*pr);col*=1.-ed;a+=ed*(1.-a);
      float r=smoothstep(-1.55,-.35,d)*hi*mix(.72,.56,dark)+exp(d/3.2)*hi*mix(.07,.08,dark)+glow.w*exp(-dot(p-glow.xy,p-glow.xy)/3600.)*mix(.34,.24,dark);r=clamp(r,0.,1.);
      col=col*(1.-r)+r;a=a*(1.-r)+r;o=vec4(min(col,vec3(a)),a)*cv+vec4(0.,0.,0.,sh)*(1.-cv)*(1.-a*cv);o*=al;}`;
  let cv, gl, P, U = {}, tex, tmp = document.createElement('canvas'), tx = tmp.getContext('2d'), W = 0, V = 0, Y0 = 0, dpr = 1, raf = 0, watch = 0, m = new Map(), last = 0, lineAt = 0, TS = 1, TV = [0, 1, 1], SP = null, src = false, clear = true, glow = [0, 0, 0, 0], press = null, C = null;
  function boot() {
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) return false;
    P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { console.warn('玻璃', gl.getShaderInfoLog(h)); return false; } gl.attachShader(P, h); }
    gl.bindAttribLocation(P, 0, 'a'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false; gl.useProgram(P); U = {}; for (const k of ['box', 'v', 'tv', 'T', 'dpr', 'dark', 'R', 'Q', 'pr', 'al', 'ls', 'pri', 'glow']) U[k] = gl.getUniformLocation(P, k);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(U.T, 0); W = 0; return true;
  }
  const hex = s => { s = (s || '').trim(); if (/^#\w{6}/.test(s)) return [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16) / 255); return (s.match(/[\d.]+/g) || [160, 120, 50]).slice(0, 3).map(v => v / 255); };
  /* 顏色跟著外觀：主鍵用那種外觀的主色（紙本是朱紅印章），字的深淺看主色多亮 */
  const TK = () => ['gd', 'gdK', 'lnDk', 'lnMx'].map(c => H.classList.contains(c) ? 1 : 0).join('') + (H.dataset.lk || '') + (H.dataset.u2look || '');   /* 只有外觀換了才重算顏色：H 上還有很多跟顏色無關的 class，每換一次就逼整頁重算樣式（切換時卡的原因之一） */
  function tone() { const s = getComputedStyle(H), dk = H.classList.contains('gdK') ? 1 : 0, look = H.dataset.lk || ''; let p = look === 'paper' ? hex('#b8452f') : look ? hex(s.getPropertyValue('--gdLn')) : dk ? hex('#d9b873') : hex('#b98d3c'); const lu = p[0] * .3 + p[1] * .59 + p[2] * .11; H.style.setProperty('--lqOn', lu > .64 ? '#1c1710' : '#ffffff'); H.style.setProperty('--lqMi', `rgb(${p.map(v => Math.round((dk ? mix(v, 1, .45) : v * .42) * 255))})`); H.style.setProperty('--lqP', `rgb(${p.map(v => Math.round(v * 255))})`); const pn = hex(s.getPropertyValue('--gdP').replace(/^.*(#\w{6}).*$/, '$1')); C = { key: TK(), dk, pri: p, ink: hex(dk ? '#e9e3d6' : '#26231d') }; }
  /* 量按鍵：只有會動的那一小段時間才量。位置和大小就是按鍵當下的樣子，玻璃和圖示永遠疊在一起 */
  function read() {
    let lo = 1e9; const vh = innerHeight, qp = document.body.classList.contains('quiet') && $('qPanel'), Q0 = qp && qp.offsetWidth ? qp.getBoundingClientRect() : null; for (const k of m.values()) k.on = 0; for (const id of IDS) { const e = get(id); if (!e || !e.offsetWidth) continue; const r = e.getBoundingClientRect(); if (r.bottom < vh - 230 || r.top > vh || e.offsetWidth > 420) continue; if (Q0 && r.top > Q0.top - 4 && r.left > Q0.left && r.right < Q0.right) continue;   /* 打字面板是透的，後面那顆不要畫出來 */ let o = 1; for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden') { o = 0; break; } if (q !== e || id !== 'vbtn' || +c.opacity < .3) o *= +c.opacity; } if (o < .02) continue;
        const main = id === 'vbtn' ? 1 : (id === 'nttBtn' && e.classList.contains('on')) || (id === 'mxMicP' && document.body.classList.contains('mxMicPaused')) ? 1 : 0; const k = m.get(id) || { o: 0, p: main }; m.set(id, Object.assign(k, { on: 1, id, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width / 2, h: r.height / 2, to: o, main })); lo = Math.min(lo, r.top); }
    return lo;
  }
  /* 位置跟著按鍵，只有深淺和顏色慢慢變：出現就淡進來，不見就在原地淡出，不從別顆鍵裡分出來 */
  function flow(dt) {
    let go = false; const near = (a, b, tau) => { const v = RM.matches ? b : mix(a, b, 1 - Math.exp(-dt / tau)); if (Math.abs(v - b) < .01) return b; go = true; return v; };
    for (const [id, k] of m) { k.o = near(k.o, k.on ? k.to : 0, 55); k.p = near(k.p, k.main, 110); if (!k.on && !k.o) m.delete(id); }
    return go;
  }
  /* 玻璃現在的輪廓，line-ui.js 用它把線挖掉；o＝淡到多少，線就接回多少 */
  function shape() {
    if (!H.classList.contains('lqOn') || clear) return null; const ids = {}, list = [];
    for (const k of m.values()) { ids[k.id] = 1; if (k.o <= .02 || k.w < 2) continue; const c = new Path2D(); c.roundRect(k.x - k.w + .8, k.y - k.h + .8, k.w * 2 - 1.6, k.h * 2 - 1.6, Math.max(0, Math.min(k.w, k.h) - .8)); list.push([c, k.o]); }
    return list.length ? { ids, list } : null;
  }
  function size(lo) { const y = Math.max(0, Math.floor(Math.min(lo - 40, innerHeight - 110))), w = innerWidth, h = innerHeight - y, d = Math.min(2, devicePixelRatio || 1); if (w === W && h === V && d === dpr && y === Y0) return; W = w; V = h; dpr = d; Y0 = y; TS = H.classList.contains('ntSm') ? 1 : d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); dk0 = ''; cv.style.cssText = `position:fixed;left:0;top:${y}px;width:${w}px;height:${h}px;z-index:5;pointer-events:none`; src = false; }
  let dk0 = '', ver = 0;
  function draw() {
    if (!C || C.key !== TK()) tone(); const show = [...m.values()].some(k => k.o > .02); if (!show && clear) { dk0 = ''; return; } { const k = [C.key, ver, cv.width, cv.height, Y0, press ? [press.id, glow.map(v => v.toFixed(3))] : '', ...[...m.values()].map(k => [k.id, k.x, k.y, k.w, k.h, k.o, k.p].map(v => v.toFixed ? v.toFixed(2) : v))].join(); if (src && !clear && k === dk0) return; dk0 = src ? k : ''; }   /* 和上一格一模一樣就不重畫 */ gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); clear = !show; if (!show) return;
    if (!src) { tmp.width = tmp.height = 1; TV = [0, 1, 1]; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tmp); gl.generateMipmap(gl.TEXTURE_2D); src = true; ver++; window.__ntLq.sig = ''; window.__ntLq.want && window.__ntLq.want(); }
    gl.uniform2f(U.v, W, V); gl.uniform3f(U.tv, TV[0], TV[1], TV[2]); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.dark, C.dk); gl.uniform1f(U.ls, Math.log2(TS)); gl.uniform3fv(U.pri, C.pri); 
    for (const k of m.values()) { if (k.o <= .02 || k.w < 2) continue; const y = k.y - Y0; gl.uniform4f(U.R, k.x, y, k.w, k.h); gl.uniform1f(U.Q, Math.min(k.w, k.h)); gl.uniform1f(U.pr, k.p); gl.uniform1f(U.al, k.o); gl.uniform4f(U.glow, glow[0], glow[1] - Y0, 0, press && press.id === k.id ? glow[3] : 0);
      gl.uniform4f(U.box, k.x - k.w - 36, y - k.h - 36, k.w * 2 + 72, k.h * 2 + 76); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (!H.classList.contains('lqOn')) H.classList.add('lqOn');
  }
  let alive = false, last0 = 0; const move = t => { const dt = Math.min(120, Math.max(1, t - last || 16)); last = t; if (t < watch) { const lo = read(); if (lo < 1e9) size(lo); } return alive = flow(dt) || t < watch; };
  /* 看著筆記或檔案頁時學習頁是藏著的，一格都不畫；換回來那一刻再量一次 */
  const seen = () => { try { return parent === window || parent.document.body.matches('.L,.S') || !parent.document.body.matches('.N,.Q'); } catch (e) { return true; } };
  function step(t) {
    raf = 0; if (!seen()) { watch = 0; return; }
    /* 橫拿並排：這些鍵在一條有底的橫列裡，畫布在它底下看不到，用靜態玻璃 */
    if (document.body.classList.contains('v15m')) { watch = 0; if (H.classList.contains('lqOn')) { H.classList.remove('lqOn'); if (gl && !gl.isContextLost()) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } clear = true; } return; } if (window.__ntPace.cheap || document.hidden || !gl || gl.isContextLost()) return; /* 形狀在動的時候由線那邊帶著畫（線挖掉的地方和玻璃要在同一格）；線沒在畫才自己來 */
    let go = false; if (t - lineAt > 90) go = move(t); else if (t < watch || alive) go = true; if (go && window.__ntLq.want) window.__ntLq.want(); const dt = Math.min(50, t - last0 || 16); last0 = t;
    if (press) { const a = press.on ? 1 : 0; press.v = mix(press.v, a, 1 - Math.exp(-dt / 70)); glow[3] = press.v; if (Math.abs(press.v - a) < .01) { press.v = a; if (!a) press = null, glow[3] = 0; } else go = true; }
    draw(); if (go) { window.__ntPace.tick(); kick(); }
  }
  const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(step); }, look = (ms = 700) => { watch = Math.max(watch, now() + ms); kick(); };
  window.__ntLq = {
    /* line-ui.js 每畫完一格就交過來：q＝那張畫布最上面在畫面的哪裡 */
    src: null, sig: '', line(c, q, d, sg) { this.src = [c, q, d]; if (window.__ntPace.cheap || !gl || !W || gl.isContextLost()) return; if (!seen()) { src = false; return; }   /* 學習頁藏著：不抓線、不傳圖 */ const t = now(); lineAt = t; if (t < watch || alive) move(t); if (!m.size) { src = false; this.sig = ''; if (!clear) draw(); return; }   /* 1/1：上課大半時間按鍵都收起來，沒有玻璃要折射線；以前照樣每格把整張空圖傳給顯示卡 */ let a = 1e9, b = -1e9; for (const k of m.values()) { a = Math.min(a, k.x - k.w); b = Math.max(b, k.x + k.w); } a = Math.max(0, Math.floor(a / 40 - 2) * 40); b = Math.min(c.width / d, Math.ceil(b / 40 + 2) * 40);
      /* 線沒在動、按鍵也沒跑出上次抓的範圍：圖和上一格一樣，不用再傳一次給顯示卡 */ const g = sg && [sg, a, b, Y0, W, V, TS].join(); if (g && g === this.sig && src) { if (!document.body.classList.contains('v15m')) draw(); if (!raf && (alive || press)) raf = requestAnimationFrame(step); return; } this.sig = g || ''; const w = Math.max(1, Math.round((b - a) * TS)), v = Math.round(V * TS); if (tmp.width !== w || tmp.height !== v) { tmp.width = w; tmp.height = v; } else tx.clearRect(0, 0, w, v); const h = c.height / d; if (b > a) tx.drawImage(c, a * d, 0, (b - a) * d, c.height, 0, (q - Y0) * TS, (b - a) * TS, h * TS); TV = [a, w / TS, v / TS];   /* 只抓、只傳按鍵附近那一段。1/1：以前傳整條螢幕寬，老師講話時線每格都在動，平板上是講課最花顯示卡的一件事 */ gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tmp); gl.generateMipmap(gl.TEXTURE_2D); src = true; ver++; if (seen() && !document.body.classList.contains('v15m')) draw(); if (!raf && (alive || press)) raf = requestAnimationFrame(step); },
    shape,
    look, get st() { return { keys: [...m.values()], W, V, Y0, on: H.classList.contains('lqOn'), raf: !!raf }; }, frames: 0
  };
  const S = ['#mxKb', '#mxMicP', '#nttBtn', 'body:not(.v15m) #lnEnd', 'body.u2home #inkBar button[data-t=add]'], X = 'html.lqOn:not(#_#_#_#_#_#_#_#_)', Y = 'html.gd:not(.lqOn):not(#_#_#_#_#_#_#_#_)', st = document.createElement('style');
  st.textContent = `${S.map(s => X + ' ' + s).join()}{background:none!important;box-shadow:none!important;border-color:transparent!important}
  ${X} #vbtn{background:none!important;box-shadow:none!important;outline:0!important}
  ${X} #vbtn svg{stroke:var(--lqMi)!important}${X} #vbtn .v15wv i,${X} #vbtn .bar{background:var(--lqMi)!important}${X} #vbtn>.lnGl{color:var(--lqMi)!important}
  ${Y} #vbtn{background:var(--lqP)!important;box-shadow:inset .8px 1px .7px -.4px rgba(255,255,255,.34),0 8px 18px -8px rgba(40,30,12,.45)!important;outline:0!important}
  ${Y} #vbtn svg{stroke:var(--lqOn)!important}${Y} #vbtn .v15wv i,${Y} #vbtn .bar{background:var(--lqOn)!important}${Y} #vbtn>.lnGl{color:var(--lqOn)!important}
  ${X} body.mxMicPaused #mxMicP,${X} #nttBtn.on{color:var(--lqMi)!important}${X} body.mxMicPaused #mxMicP svg{stroke:currentColor!important}
  ${X} #vbtn .uxR{opacity:0!important}`;
  const quit = () => { H.classList.remove('lqOn'); cv && (cv.style.display = 'none'); }; window.__ntPace.off = quit;
  function start() {
    if (!$('vbtn')) return void setTimeout(start, 200); document.head.appendChild(st); tone(); new MutationObserver(() => { if (seen() && C.key !== TK()) tone(); }).observe(H, { attributes: true, attributeFilter: ['class', 'data-lk'] }); if (window.__ntPace.cheap) return;
    cv = document.createElement('canvas'); cv.id = 'lqG'; cv.setAttribute('aria-hidden', 'true'); cv.dataset.moGhost = cv.dataset.nqGhost = '1'; if (!boot()) return; document.body.appendChild(cv);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); dk0 = ''; H.classList.remove('lqOn'); clear = true; }); cv.addEventListener('webglcontextrestored', () => { if (boot()) look(); });
    const hit = e => e.target.closest && e.target.closest('#vbtn,#mxKb,#mxMicP,#nttBtn,#lnEnd,#inkBar button[data-t=add]');
    addEventListener('pointerdown', e => { const h = hit(e); if (h) { press = { id: h.id || '+', v: press ? press.v : 0, on: true }; glow = [e.clientX, e.clientY, 0, 0]; } look(h ? 900 : 500); }, { capture: true, passive: true });
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (press) press.on = false; look(700); }, { capture: true, passive: true });
    for (const k of ['transitionrun', 'transitionend']) document.addEventListener(k, e => { if (hit(e) && !e.target.closest('.v15wv,.uxR,.lnGl')) look(k === 'transitionrun' ? 700 : 200); }, { capture: true, passive: true });
    const mo = new MutationObserver(() => look(500)); mo.observe(H, { attributes: true, attributeFilter: ['class', 'data-lk'] }); mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-ux'] }); addEventListener('resize', () => look(600)); document.addEventListener('visibilitychange', () => look(400)); try { if (parent !== window) { let o = seen(); new MutationObserver(() => { const v = seen(); if (v && !o) { if (!src && window.__ntLq.want) window.__ntLq.want(); look(600); } o = v; }).observe(parent.document.body, { attributes: true, attributeFilter: ['class'] }); } } catch (e) {} look(2500);
  }
  start();
})();
