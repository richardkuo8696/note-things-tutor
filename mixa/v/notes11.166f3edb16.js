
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
  const GEN = '622f4859'; if (LS.get('nt_lqV') !== GEN) { if (LS.get('nt_lqS') !== '0') try { localStorage.removeItem('nt_lqS'); } catch (e) {} LS.set('nt_lqV', GEN); }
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
    const B = { learn: ['#lnMenu', 'body:not(.u2home) #inkBar', '#settings', '#clov'], notes: ['#nqMoreM', '#lnPgM', 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)', '#nqPg .menu', 'main > nav[aria-label="工具列"]', 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])'], shell: ['#nav'] }[window.LINE_PAGE] || [];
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

/* 即時折射（12/30 晚 Richard：只有學習頁那排鍵像液態玻璃，其他都像毛玻璃）。
   網頁元素沒辦法當貼圖抓下來，glass.js 的畫布折射不到字和圖卡；這裡改用瀏覽器自己的 backdrop-filter 接一段 SVG 位移：
   每一種大小算一張「這一點的光從哪裡來」的圖（和 glass.js 同一條司乃耳公式），底下是什麼就彎什麼，捲動也跟著，不用重抓。
   - 靠邊清楚、彎得多；中間糊一點，字才讀得到。紅綠藍彎的角度差一點（色散）。
   - 只有 Chromium 系（電腦、三星）看得懂；iPad、Firefox 不掛 lqS，退回 glass.js 的靜態玻璃和選單快照。
   - 樣式寫在樣式表、只把濾鏡編號放在 --lqf：fluid.js 會改寫元素上的 backdrop-filter，不能跟它搶。
   - 筆記工具列：電腦用這裡的；觸控平板仍由 edge-veil.js 畫（寫字時不能多一層濾鏡）。
   白底上看得出玻璃靠的是：上緣暖、下緣冷的折射色，一圈亮邊，和比較深的影子。 */
(() => {
  'use strict';
  const H = document.documentElement, P = window.LINE_PAGE, sm = () => H.classList.contains('ntSm'); if (P === 'phone' || !window.__ntOpt || (window.__ntPace && window.__ntPace.cheap)) return; try { if (localStorage.getItem('nt_glass') === '0') return; } catch (e) {}
  if (!/Chrom(e|ium)\//.test(navigator.userAgent) || /iPad|iPhone|Firefox/.test(navigator.userAgent) || !CSS.supports('backdrop-filter', 'url(#a)')) return;
  /* 整個介面的清單（和 kit.js 的分類對得起來；加新元件時兩邊都要加）。
     key 浮著的鍵、bar 橫列、panel 面板與選單：有濾鏡。in 面板裡面的鍵、卡片、選項：玻璃不疊玻璃，只有邊光和透，不掛濾鏡。main 主要鍵：有顏色的玻璃。bead 選取框 */
  const SET = {
    shell: [['bar', '#nav>.lqB'], ['panel', '#menu,#setp,#set:not(:has(#setp)),#ntAgentVeil>*'], ['bar', '#sx'], ['in', '#set button:not(#dnT,#pgT),#menu button'], ['fld', '#set select']],
    learn: [['main', '#qSend,.mxVoice,#nttBtn.on,.lnPill:not(.w),#settings button:is(.pri,.go,#ssave),#ntAgentPanel button:is(.pri,.go),.ntq-btns button.pri,#ntt button:is(.p,.sel):not(.t,.x),#ntGate form button,.mxBtn.pri,#nttEnd button.p'],
      ['key', '#lnMo,#lnRc,#lnTip,.lnPill.w,#cvBar button,#solveBar button'], ['key', '#qMini'], ['bar', '#v15kb,body:not(.u2home) #inkBar,#upPill,#btToast,#catToast,#pwaToast,#solveBar'],
      ['fld', '#qIn,#settings :is(select,textarea,input:not([type]),input[type=text],input[type=url],input[type=password]),#ntAgentPanel textarea,#ntt input,#ntGate input'], ['in', '#ntt section.pan,#ntt .gr,#qOpts button,#inkBar button.act,#ntqScrim button.on'],
      ['panel', '#qPanel,#lnTell,#ntTell,body.v15mute #v15mcap,#lnMenu,#settings,#clov,#cvPanel,#catDel,#agMenu,#ntAgentPanel,.ntq-card,#nttEnd,.mxCard,#ntGate .bx,#setp'],
      ['in', '#lnMenu .tl button,#lnMenu .sg button,.lnStart button,.mgCup,#mxRec .it,#settings button,#ntAgentPanel button,.ntq-btns button,#ntt button:not(.t,.x),.mxBtn,#nttEnd button,#catDel button,#clov .it']],
    notes: [['main', '#ntFiles .nfBtn.pri,#hoGo,#hoSave,#v5Add,section[aria-label="AI 整理"] :is(._primary_1ryp0_46,._primary_1v79y_45,._primary_1yi4o_31,._primary_r2n8g_73)'], ['bar', '#nqSw,#nqTabs,#nqRec,#nqTxDone,#nqHov,#nqLzPill,#nqLinkL'], ['key', '#nqAnsTab,#nqCTab,#ntFiles .nfBtn,#ntFiles .nfMini:not(.ico),#v5Gear'],
      ['bar', '#nqImgBar,#nqSnap .bar' + (sm() ? '' : ',main > nav[aria-label="工具列"],main > div.glass.solid:has(> button[aria-label="頁面總覽"])')], ...(sm() ? [] : [['main', '#nqAI,._dock_l4mik_1 ._send_l4mik_20'], ['bar', '._dock_l4mik_1 form,#nqWelcome']]), ['fld', '#ntHo input[type=text],#ntHo textarea,#nfDlg input,#nqFind input,#nqTxEd textarea,._dock_l4mik_1 textarea'], ['panel', '#nfFolders,#nqFind,#nqExamSet,#nqTbx,#nqGest,#nqToast,#nqCard,#nqLook,#nqRad .pn,#nqOnb>*,.nq3,#nqSide,#nqLesson,#nqpSet,#nqMoreM,#nqImgMenu,#nqPBM,#lnPgM,#v5Pop,#nqPg .menu,#nqPg .sh,aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11),#nfDlg .nfSheet,#ntHo .hoSheet,section[aria-label="AI 整理"],._dock_l4mik_1>._thread_l4mik_27'],
      ['in', '.lnStart button,.mgCup,.mvBig,#nfFolders button,#ntHo .hoChips button,#ntHo .hoCont,#nfDlg .nfOpts button,aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) :is(._preset_1471r_37,._brushBtn_1471r_129,:is(._preview_1471r_61,._preview_nn30s_14,._preview_rziz4_50)),section[aria-label="AI 整理"] button']]
  }[P] || [];
  /* 選取框底下是半透明的切換列：三色分開再疊回來透明度會算錯（變灰），所以它不分色 */
  /* b 斜面寬、t 厚、f 中間多糊、c 色散、z 放大 */
  const K = { bar: { b: 19, t: 21, f: 0, c: .012, s: 1.18 }, key: { b: 17, t: 21, f: 0, c: .012, s: 1.18 }, panel: { b: 36, t: 42, f: 7, c: .06, s: 1.25 }, main: { b: 17, t: 21, f: 0, c: .085 }, bead: { b: 15, t: 17, f: 0, c: 0 } };
  const NS = 'http://www.w3.org/2000/svg', el = (n, a, ...k) => { const e = document.createElementNS(NS, n); for (const x in a) e.setAttribute(x, a[x]); e.append(...k); return e; };
  let svg = null; const have = new Map(); let no = 0;
  const bend = (u, b, t) => { const y = Math.pow(Math.max(1 - u ** 4, 1e-4), .25), h = Math.atan(Math.min(u ** 3 / y ** 3, 9)); return (y * b * .55 + t) * Math.tan(h - Math.asin(Math.sin(h) / 1.5)); };
  function maps(w, h, r, k) {
    const c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = m.width = w; c.height = m.height = h; const x = c.getContext('2d'), y = m.getContext('2d'), D = x.createImageData(w, h), E = y.createImageData(w, h), d = D.data, e = E.data, b = Math.min(k.b, Math.min(w, h) / 2 * .98), top = bend(.985, b, k.t) + (k.z || 0) * w / 2, S = top * 2.04;
    /* 左右、上下對稱，只算左上四分之一再鏡射 */
    const hw = (w + 1) >> 1, hh = (h + 1) >> 1, set = (i, j, vx, vy, q) => { const o = (j * w + i) * 4; d[o] = 127.5 + vx / S * 255; d[o + 1] = 127.5 + vy / S * 255; d[o + 2] = 0; d[o + 3] = 255; e[o] = e[o + 1] = e[o + 2] = 255; e[o + 3] = q; };
    for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) {
      const px = i + .5 - w / 2, py = j + .5 - h / 2, qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - h / 2 + r; let gx = 0, gy = 0, s;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); s = l - r; gx = qx / l; gy = qy / l; } else if (qx > qy) { s = qx - r; gx = 1; } else { s = qy - r; gy = 1; }
      const u = Math.min(.985, Math.max(0, 1 + s / b)), a = u > 0 ? bend(u, b, k.t) : 0; let vx = -gx * Math.sign(px) * a, vy = -gy * Math.sign(py) * a; if (k.z) { vx -= px * k.z; vy -= py * k.z; }
      const z = Math.min(1, Math.max(0, (u - .12) / .55)), q = 255 * z * z * (3 - 2 * z), I = w - 1 - i, J = h - 1 - j; set(i, j, vx, vy, q); if (I !== i) set(I, j, -vx, vy, q); if (J !== j) { set(i, J, vx, -vy, q); if (I !== i) set(I, J, -vx, -vy, q); }
    }
    x.putImageData(D, 0, 0); y.putImageData(E, 0, 0); return [c.toDataURL(), m.toDataURL(), S];
  }
  /* 只讓後面的顏色飽和一點，不加白也不加黑（12/31 19:14 Richard：不要白霧，單純玻璃透明就好）。字讀不讀得到靠兩件事：中間糊一點，和字自己看底下的亮暗換深淺（tones） */
  const toned = (i, k, out) => [el('feColorMatrix', { in: i, type: 'saturate', values: k.s, result: out })];
  function filter(w, h, r, kind, d) {
    const key = [w, h, r, kind, d].join(); let id = have.get(key); if (id) return id; const k = K[kind], [map, rim, S] = maps(w, h, r, k); id = 'lq' + (++no);
    if (!svg) { svg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true' }); svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'; svg.dataset.moGhost = svg.dataset.nqGhost = '1'; H.appendChild(svg); }
    const box = { x: 0, y: 0, width: w, height: h }, im = (u, n) => el('feImage', { ...box, href: u, preserveAspectRatio: 'none', result: n }), mv = (s, n) => el('feDisplacementMap', { in: 'SourceGraphic', in2: 'm', scale: (S * s).toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: n }), only = (a, n, i) => el('feColorMatrix', { in: a, type: 'matrix', values: [0, 1, 2].map(q => [0, 1, 2, 3, 4].map(z => z === i && q === i ? 1 : 0).join(' ')).join(' ') + ' 0 0 0 0 1 0'.slice(2), result: n });
    const f = el('filter', { id, ...box, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, im(map, 'm'), ...!k.c ? [mv(1, 'c0'), el('feGaussianBlur', { in: 'c0', stdDeviation: .55, result: 'c' })] : [mv(1 - k.c, 'r0'), only('r0', 'r', 0), mv(1, 'g0'), only('g0', 'g', 1), mv(1 + k.c, 'b0'), only('b0', 'b', 2), el('feBlend', { in: 'r', in2: 'g', mode: 'screen', result: 'rg' }), el('feBlend', { in: 'rg', in2: 'b', mode: 'screen', result: 'd' }), el('feGaussianBlur', { in: 'd', stdDeviation: .8, result: 'c' })]);
    if (k.s) f.append(...toned('c', k, 'c'));
    if (k.f) f.append(im(rim, 'e'), el('feComposite', { in: 'c', in2: 'e', operator: 'in', result: 'sharp' }), el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: k.f, edgeMode: 'duplicate', result: 'soft' }), ...toned('soft', k, 'soft'), el('feMerge', {}, el('feMergeNode', { in: 'soft' }), el('feMergeNode', { in: 'sharp' })));
    else if (k.c && kind !== 'main') f.append(im(rim, 'e'), el('feComposite', { in: 'c', in2: 'e', operator: 'in', result: 'sharp' }), ...toned('SourceGraphic', k, 'soft'), el('feMerge', {}, el('feMergeNode', { in: 'soft' }), el('feMergeNode', { in: 'sharp' })));   /* 中間完全不動、不糊；只有彎過來的邊順一下鋸齒 */
    svg.append(f); have.set(key, id); if (have.size > 60) { const [a, b] = have.entries().next().value; if (!document.querySelector(`[data-lq-id="${b}"]`)) { have.delete(a); const o = document.getElementById(b); o && o.remove(); } } return id;
  }
  /* 定案樣本的光邊：左上一個光源，左上亮、右下接到一道淡的，其他方向幾乎沒有；內側暗一點點才有厚度。做成九宮格圖，同樣圓角共用一張。c＝有顏色的玻璃，光從左上進去、在右下聚起來 */
  const rims = new Map(), rim = (R, d, a = 1, c = 0) => { const D = Math.min(3, Math.max(1, devicePixelRatio || 1)), S = Math.max(1, R), key = [R.toFixed(1), d, a, c, D].join(); let v = rims.get(key); if (v) return v;
    const s = Math.ceil(S * D), n = s * 2 + 2, k = s / S, x = document.createElement('canvas'); x.width = x.height = n; const g = x.getContext('2d'), I = g.createImageData(n, n), o = I.data, h = n / 2, sm = (p, q, t) => { t = Math.min(1, Math.max(0, (t - p) / (q - p))); return t * t * (3 - 2 * t); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const px = i + .5 - h, py = j + .5 - h, qx = Math.max(0, Math.abs(px) - 1), qy = Math.max(0, Math.abs(py) - 1), l = Math.hypot(qx, qy), e = (l - s) / k, cv = Math.min(1, Math.max(0, .5 - e * D)); if (!cv) continue;
      const nx = l ? qx / l * Math.sign(px) : 0, ny = l ? qy / l * Math.sign(py) : 0, nl = -.5524 * nx - .8336 * ny, hi = Math.max(nl, 0) ** 1.6 + .62 * Math.max(-nl, 0) ** 2.2 + .1, u = Math.max(0, 1 + e / Math.min(19, S)), f = u ** 4;
      const w = Math.min(1, a * (sm(-1.55, -.35, e) * hi * (d ? .62 : .75) + Math.exp(e / 3.2) * hi * (d ? .08 : .07)) + c * .13 * u * u * Math.max(0, -nl)), b = Math.min(1, a * ((d ? 0 : .2) * Math.exp(-(((e + .2) / .8) ** 2)) * (1 - .6 * hi) + (d ? .16 : .1) * f * (1 - hi) * (c ? .4 : 1))), A = w + b * (1 - w), q = (j * n + i) * 4, y = A ? w / A * 255 : 0; o[q] = o[q + 1] = o[q + 2] = y; o[q + 3] = A * cv * 255; }
    g.putImageData(I, 0, 0); v = `url(${x.toDataURL()}) ${s} fill / ${S}px / 0 stretch`; if (rims.size > 80) rims.delete(rims.keys().next().value); rims.set(key, v); return v; };
  const Z = ':not(#_#_#_#_#_#_#_#_)', X = 'html.gd.lqS' + Z, SWS = '#settings input[type=checkbox],#dnT i,#pgT i', SW = ([c, a = '', b = a], n) => [P === 'learn' && `${X} #settings input[type=checkbox]${c}${n ? '::before' : ''}`, P === 'shell' && `${X} ${a || '#dnT i'}${n ? '::after' : ''}`, P === 'shell' && `${X} ${b || '#pgT i'}${n ? '::after' : ''}`].filter(Boolean).join() || 'x-none', st = document.createElement('style');
  st.textContent = `${X}{--lqCap:rgba(60,48,24,.12);--lqT:var(--gdPanF,#faf9f6);--lqK:none;
      --lqE:inset .8px 1px .7px -.4px rgba(255,255,255,.9),inset -.8px -1px .7px -.4px rgba(255,255,255,.6),inset 0 -3px 5px -4px rgba(72,82,108,.16),0 0 0 .6px rgba(52,42,22,.14);--lqD:0 0 3px rgba(40,30,12,.05),0 6px 18px -2px rgba(40,30,12,.13);--lqDk:0 0 3px rgba(40,30,12,.05),0 5px 10px -6px rgba(40,30,12,.26);--lqDp:0 3px 8px rgba(40,30,12,.08),0 26px 54px -20px rgba(40,30,12,.42)}
    html.gd.gdK.lqS${Z}{--lqCap:rgba(255,255,255,.17);--lqK:none;
      --lqE:inset 0 0 0 .6px rgba(255,255,255,.085),inset .8px 1px .7px -.4px rgba(255,255,255,.3),inset -.8px -1px .7px -.4px rgba(255,255,255,.13),0 0 0 .6px rgba(0,0,0,.4);--lqD:0 0 3px rgba(0,0,0,.16),0 6px 18px -2px rgba(0,0,0,.42);--lqDk:0 0 3px rgba(0,0,0,.16),0 5px 10px -6px rgba(0,0,0,.62);--lqDp:0 28px 60px -20px rgba(0,0,0,.9)}
    /* 後面亮就深色字、後面暗就淺色字（Apple 的規則）：小的鍵和橫列各看各的，大面板不換 */
    ${X} [data-lq-t=l]{--lqK:none;
      --lqE:inset .8px 1px .7px -.4px rgba(255,255,255,.9),inset -.8px -1px .7px -.4px rgba(255,255,255,.6),inset 0 -3px 5px -4px rgba(72,82,108,.16),0 0 0 .6px rgba(52,42,22,.14);--lqD:0 0 3px rgba(40,30,12,.05),0 6px 18px -2px rgba(40,30,12,.13);--lqDk:0 0 3px rgba(40,30,12,.05),0 5px 10px -6px rgba(40,30,12,.26);--lqDp:0 3px 8px rgba(40,30,12,.08),0 26px 54px -20px rgba(40,30,12,.42);--gdInk:#1c1a16;--ink:#1c1a16;--lnI:#1c1a16;--mut:#665d50;--gdLn:#9c7430;--gdFl:rgba(84,62,24,.17);--lqCap:rgba(60,48,24,.12);color:#1c1a16!important}
    ${X} [data-lq-t=d]{--lqK:none;
      --lqE:inset 0 0 0 .6px rgba(255,255,255,.085),inset .8px 1px .7px -.4px rgba(255,255,255,.3),inset -.8px -1px .7px -.4px rgba(255,255,255,.13),0 0 0 .6px rgba(0,0,0,.4);--lqD:0 0 3px rgba(0,0,0,.16),0 6px 18px -2px rgba(0,0,0,.42);--lqDk:0 0 3px rgba(0,0,0,.16),0 5px 10px -6px rgba(0,0,0,.62);--lqDp:0 28px 60px -20px rgba(0,0,0,.9);--gdInk:#f3f0ea;--ink:#f3f0ea;--lnI:#f3f0ea;--mut:#b9b2a5;--gdLn:#dcc08a;--gdFl:rgba(255,248,232,.145);--lqCap:rgba(255,255,255,.17);color:#f3f0ea!important}
    ${X} [data-lq-w]:not([data-lq-t]){--lqD:0 0 3px rgba(40,30,12,.05),0 6px 18px -2px rgba(40,30,12,.13);--lqDk:0 0 3px rgba(40,30,12,.05),0 5px 10px -6px rgba(40,30,12,.26)}
    /* 一半壓在紙上、一半在桌面：玻璃一樣全透明，每個圖示和字各看各的；剛好壓在紙邊上的，就在紙邊那一刀換色 */
    ${X} [data-lq-t=l]{--lqAc:#94691a}${X} [data-lq-t=d]{--lqAc:#e6c988}html.gd.gdK.lqS[data-lk]${Z} [data-lq-t=d]{--lqAc:var(--lqLn);--gdLn:var(--lqLn)}html.gd.lqS[data-lk]:not(.gdK)${Z} [data-lq-t=l]{--lqAc:var(--lqLn);--gdLn:var(--lqLn)}
    ${X} [data-lq-c]:not(svg){background:linear-gradient(90deg,var(--lqC1) var(--lqCx),var(--lqC2) 0)!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important}${X} .lqMv [data-lq-c]{background:none!important}${X} [data-lq-g]{--lqCap:rgba(128,128,128,.3)}
    ${X} [data-lq-t] :is(button,button>svg,button>span,button>b){color:var(--gdInk)!important}${X} [data-lq-t],${X} [data-lq-t] :is(button,svg){transition:color .28s ease,opacity .2s}
    ${X} [data-lq]:not([data-lq=in]){-webkit-backdrop-filter:none!important;backdrop-filter:none!important}${X} [data-lq-v]:not([data-lq=in],[data-lq-n]){-webkit-backdrop-filter:var(--lqf)!important;backdrop-filter:var(--lqf)!important}
    ${X} [data-lq]:not([data-lq=in]){border-color:transparent!important;outline-color:transparent}
    ${X} :is([data-lq=key],[data-lq=bar]){background:var(--lqK)!important;box-shadow:var(--lqE),var(--lqD)!important}
    /* 排在一起的鍵，影子不可以碰到隔壁的鍵（間隔 10px）。碰到的話，這顆一重畫，瀏覽器只重畫隔壁被影子蓋到的那一小條；隔壁的折射會去抓那一條外面、上一格已經畫好的自己，一格疊一格，右緣就冒出彩色雜點（1/1 Richard 的檔案頁截圖） */
    ${X} [data-lq=key]{--lqD:var(--lqDk)!important}${X} [data-lq=main]:not(#nqAI,.mxVoice){--lqD:var(--lqDk)!important}
    ${X} [data-lq-v][data-lq-h]:not([data-lq=in],[data-lq-n],[data-lq=panel]){-webkit-backdrop-filter:var(--lqf) opacity(.9999)!important;backdrop-filter:var(--lqf) opacity(.9999)!important}
    ${X} [data-lq=panel]{background:var(--lqK)!important;box-shadow:var(--lqE),var(--lqDp)!important}
    /* 大面板用霧面，不折射（12/30 20:16 Richard：筆刷這種頁面的液態玻璃效果差，改霧面就好）：黑面板壓在白講義上，後面的字會透上來、邊緣會多一圈灰。只有打字面板還是液態玻璃 */
    ${X} body:not(.nt-split) [data-lq=panel]:not(#qPanel){--gdPan:transparent;background:none!important}${X} [data-lq=panel][data-lq-v]:not(#qPanel){-webkit-backdrop-filter:blur(40px) saturate(1.15)!important;backdrop-filter:blur(40px) saturate(1.15)!important}html.gd.gdK.lqS${Z} [data-lq=panel][data-lq-v]:not(#qPanel){-webkit-backdrop-filter:blur(40px) saturate(1.25) brightness(var(--lqDm,.9))!important;backdrop-filter:blur(40px) saturate(1.25) brightness(var(--lqDm,.9))!important}   /* 12/31 19:14 Richard：不要白霧。面板不墊底色，靠把後面整個化開；深色外觀再把後面調暗，淺色字才讀得到。調多暗看後面：白紙壓到三成，本來就暗的幾乎不動（data-lq-p＝那張紙是亮 l 還是暗 d）。淺色外觀配黑紙：面板的字翻成淺色 */
    html[data-lq-p=l]{--lqDm:.32}html :is(#set,#setp,#ntFiles,#ntHo,#nfDlg){--lqDm:.85}
    html.gd.lqS:not(.gdK)${Z} [data-lq=panel]{--mut:#4d473d;--sub:#4a453c}html.gd.gdK.lqS[data-lq-p=l]${Z} [data-lq=panel]:not(#set,#setp,#ntFiles *,#ntHo *,#nfDlg *){--mut:color-mix(in srgb,var(--gdInk) 76%,transparent);--sub:var(--mut)}
    html.gd.lqS[data-lq-p=d]:not(.gdK)${Z} [data-lq=panel]:not(#set,#setp,#ntFiles *,#ntHo *,#nfDlg *){--gdInk:#f3f0ea;--ink:#f3f0ea;--lnI:#f3f0ea;--mut:#d6cfc2;--sub:#d6cfc2;--gdLn:#e6cc98;--gdF:rgba(255,248,232,.1);--gdFl:rgba(255,248,232,.2);--lqCap:rgba(255,255,255,.17);color:#f3f0ea!important}
    /* 光邊只有一道，用定案樣本的公式算成圖（rim()），不用 box-shadow 疊：疊的會變成一圈均勻的線再加外框，看起來是兩層框 */
    ${X} [data-lq][data-lq-r]{border-image:var(--lqR)!important;--lqE:0 0 rgba(0,0,0,0)}${X} :is(#nav>.lqL,.lqRd>.lqRl){border-image:var(--lqR);--lqE:0 0 rgba(0,0,0,0)}
    ${X} [data-lq=main]{background:var(--lqMb,color-mix(in srgb,var(--lqM) 78%,transparent))!important;box-shadow:var(--lqE),var(--lqD)!important;color:var(--lqMt,var(--lqMo))!important}   /* 和語音鍵同一種：玻璃是透的，顏色是下緣聚起來的光 */${X} [data-lq=main] :is(svg,span,b){color:inherit!important}
    ${X} [data-lq=in]{background:none!important;box-shadow:var(--lqE)!important;border-color:transparent!important;outline-color:transparent}
    ${X} [data-lq=in]:is(.on,.cur,[aria-pressed=true],[aria-checked=true]){background:color-mix(in srgb,var(--lqP) 22%,transparent)!important;box-shadow:none!important;border-image:none!important}
    ${X} #nqAI{--lqM:var(--lqP);--lqMo:var(--lqOn);--lqMb:initial;--lqMt:initial}
    ${X} :is(#lnSetNav,#nfFolders,.nfOpts,#menu,aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)) [data-lq=in]:not(.on,[aria-pressed=true],[aria-checked=true]){background:none!important;box-shadow:none!important;border-image:none!important}
    ${X} #nav{overflow:visible!important;background:none!important;box-shadow:none!important;border-color:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}${X} #nav>.lqB{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1}html.lqS.lqN:not(#_#_#_#_#_#_#_#_) #nav>.lqB{background:none!important;box-shadow:none!important;border-image:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}   /* 平板看著筆記時切換列由 edge-veil.js 畫，這裡不再疊一層 */${X} #seg{position:relative;overflow:visible!important}${X} #nav #segi{opacity:0!important}
    /* 切換列（定案樣本）：平常是一塊淡淡的膠囊、選到的字是金色；按住浮起來變成透鏡，拖過去把底下的字放大、變金色 */
    ${X} #nav>:is(.lqP,.lqG,.lqL){position:absolute;left:0;top:0;pointer-events:none;margin:0}${X} #nav>.lqP{background:var(--lqCap);will-change:transform;z-index:0;transform-origin:0 0}${X} #nav>.lqG{inset:0;z-index:2;visibility:hidden}${X} #nav>.lqG>span{position:absolute;display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;color:var(--mut)}${X} #nav>.lqG svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}${X} #nav>.lqG>.ic0 svg{width:20px;height:20px}
    ${X} #nav>.lqG.g{z-index:4}${X} #nav>.lqG.g>span,${X} #nav :is(#seg button.on,#bFolder.on),${X} #nav :is(#seg button.on,#bFolder.on)>svg{color:var(--lqAc)!important}${X} #nav{--lqAc:#94691a}html.gd.gdK.lqS${Z} #nav:not([data-lq-t]){--lqAc:#e6c988}${X} #nav[data-lq-t=l]{--lqAc:#94691a}${X} #nav[data-lq-t=d]{--lqAc:#e6c988}html.gd.lqS[data-lk]${Z} #nav:not([data-lq-t]){--lqAc:var(--gdLn)}
    ${X} #nav.lqMv>.lqG{visibility:visible}${X} #nav#nav.lqMv :is(#bFolder,#seg button).ic,${X} #nav#nav.lqMv :is(#bFolder,#seg button),${X} #nav#nav.lqMv :is(#bFolder,#seg button)>svg{color:transparent!important;transition:none!important}${X} #nav#nav.lqEd :is(#bFolder,#seg button),${X} #nav#nav.lqEd :is(#bFolder,#seg button)>svg{transition:none!important}${X} #nav #seg .sgi{transform:none!important}${X} #nav#nav.lqMv :is(#bFolder,#seg button)>svg{opacity:0!important;transition:none!important}${X} #nav #seg button{font-weight:500!important}
    ${X} #nav>.lqL{z-index:3;visibility:hidden;background:color-mix(in srgb,var(--lqCap) calc(var(--lqG,0)*100%),transparent);box-shadow:var(--lqE),0 7px 18px -5px rgba(20,14,4,.34);-webkit-backdrop-filter:var(--lqf);backdrop-filter:var(--lqf);transform-origin:50% 50%}${X} #nav.lqMv>.lqL{visibility:visible}
    ${X} #lnBead{background:var(--lqCap)!important;box-shadow:none!important}
    /* 會滑的選取框（12/30 20:17 Richard：側邊欄也要液態玻璃）：和左上切換列同一套。平常是字下面一塊淡膠囊，按下去浮起來變透鏡、滑到要去的那一列 */
    ${X} .lqRd{isolation:isolate}${X} .lqRd>button{position:relative;z-index:1;border-image:none!important}${X} .lqRd>button.on{background:none!important;box-shadow:none!important;color:var(--gdLn)!important}${X} .lqRd>button.on :is(i,span,svg){color:var(--gdLn)!important}
    ${X} .lqRd>:is(.lqRc,.lqRl){position:absolute;left:0;top:0;margin:0;padding:0;pointer-events:none;will-change:transform}${X} .lqRd>.lqRc{z-index:0;background:var(--lqCap)}${X} .lqRd>.lqRl{z-index:2;visibility:hidden;background:color-mix(in srgb,var(--lqCap) calc(var(--lqG,0)*100%),transparent);box-shadow:var(--lqE),0 6px 16px -6px rgba(20,14,4,.3);-webkit-backdrop-filter:var(--lqf);backdrop-filter:var(--lqf)}
    /* 側邊欄浮在內容上面一層：比清單亮一點，影子把它托起來 */
    ${X} #nfFolders#nfFolders{background:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:var(--lqE),var(--lqD)!important}
    /* 清單裡目前那一本：平的底，不要上緣那道光 */
    ${X} #ntFiles #nfList .nfItem.cur{background:var(--gdF)!important;box-shadow:none!important}
    ${X} aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._slider_rziz4_2 input::-webkit-slider-thumb{width:20px!important;height:16px!important;margin-top:-6.5px!important;border-radius:8px!important;background:#fbfaf7!important;box-shadow:0 1px 4px rgba(20,16,8,.32),0 0 0 .5px rgba(20,16,8,.12)!important}
    /* 開關（Apple）：平常是實心的白膠囊，按著時變成透鏡、放大到蓋過軌道，滑過去再變回實心。軌道大小和位置不變 */
    ${SW(['', ''])}{border:0!important;border-radius:14px!important;overflow:visible!important;background:var(--lqCap)!important;box-shadow:inset 0 0 0 .8px rgba(120,104,76,.26),inset 0 2px 4px -2px rgba(40,30,12,.26)!important;transition:background-color .3s ease!important}
    ${SW([':checked', '#set.dn #dnT i', '#set.pg #pgT i'])}{background:color-mix(in srgb,var(--lqM) 90%,transparent)!important;box-shadow:inset 0 0 0 .8px rgba(255,255,255,.2),inset 0 2px 4px -2px rgba(0,0,0,.4)!important}
    ${SW(['', ''], 1)}{content:"";left:3px!important;top:3px!important;width:27px!important;height:22px!important;border-radius:11px!important;transform:none!important;translate:0 0!important;scale:1!important;background:linear-gradient(180deg,#fff,#f6f3ec)!important;box-shadow:0 1px 3px rgba(20,16,8,.3),0 0 0 .5px rgba(20,16,8,.1)!important;transition:translate .55s cubic-bezier(.28,.4,.1,1),scale .28s cubic-bezier(.28,.4,.1,1),background-color .2s,box-shadow .2s!important}
    ${SW([':checked', '#set.dn #dnT i', '#set.pg #pgT i'], 1)}{translate:13px 0!important}
    ${SW(['.lqOn', '#dnT i.lqOn', '#pgT i.lqOn'], 1)}{scale:1.36!important;background:var(--lqK)!important;box-shadow:var(--lqE),0 4px 10px -3px rgba(20,14,4,.4)!important;-webkit-backdrop-filter:var(--lqf);backdrop-filter:var(--lqf)}
    @media(prefers-reduced-motion:reduce){${SW(['', ''], 1)}{transition:none!important;scale:1!important}}
    ${X} [data-lq-f]:focus{box-shadow:inset 0 0 0 1.4px color-mix(in srgb,var(--lqP) 78%,transparent),var(--lqE)!important}${X} [data-lq-f]{color:var(--gdInk)}
    /* 電腦的輔助設定：減少透明度＝變霧、不透；增加對比＝近乎實色加清楚的框（Apple 的規則）。視窗沒在用時玻璃退後 */
    ${X}.lqAway{--lqD:0 1px 3px rgba(0,0,0,.08);--lqDp:0 12px 30px -18px rgba(0,0,0,.34)}
    @media(prefers-reduced-transparency:reduce){${X} [data-lq]:not([data-lq=in],[data-lq=main]){background:color-mix(in srgb,var(--lqT) 90%,transparent)!important}}
    @media(prefers-contrast:more){${X} [data-lq]:not([data-lq=main]){background:var(--lqT)!important;box-shadow:0 0 0 1.5px var(--gdInk)!important}}`;
  document.head.appendChild(st); H.classList.add('lqS');
  const look = () => H.classList.contains('gdK') ? 1 : 0, dark = e => { const t = e.closest('[data-lq-t]'); return t ? t.dataset.lqT === 'd' ? 1 : 0 : look(); };
  /* 先全部量完再一起寫：量一個、寫一個，每一個都逼整頁重算樣式（換外觀時按鍵沒反應的原因之一） */
  const edge = (e, kind) => { const w = e.offsetWidth, h = e.offsetHeight; if (w < 12 || h < 12) return null; const cs = getComputedStyle(e), R = Math.min(w / 2, h / 2, parseFloat(cs.borderTopLeftRadius) || 0), sh = cs.cornerTopLeftShape || cs.cornerShape || 'round', flat = R < 5 || !/^(round|superellipse\(1\))?$/.test(sh.trim()); if (flat) return { w, h, R, go: () => { delete e.dataset.lqR; } };
    return { w, h, R, go: () => { const v = rim(R, dark(e), kind === 'panel' ? .55 : kind === 'in' ? .5 : .9, kind === 'main' ? 1 : 0); if (e.__lqr !== v) { e.__lqr = v; e.style.setProperty('--lqR', v); } e.dataset.lqR = '1'; } }; };
  const plan = e => { const kind = e.dataset.lq, q = edge(e, kind); if (!q) return null; if (kind === 'in' || 'lqN' in e.dataset || kind === 'panel' && e.id !== 'qPanel' || q.w * q.h > 9e5) return q.go; return () => { q.go(); const id = filter(q.w, q.h, Math.round(q.R), kind, kind === 'main' || kind === 'bead' ? 0 : dark(e)); if (e.dataset.lqId === id) return; e.dataset.lqId = id; e.style.setProperty('--lqf', `url(#${id})`); }; };
  const fits = l => { const g = []; for (const e of l) { const f = plan(e); if (f) g.push(f); } for (const f of g) f(); }, fit = e => fits([e]);
  /* 這一頁現在藏在別頁後面：什麼都不用做，換回來時再補 */
  const hid = () => { try { return P !== 'shell' && parent !== window && !parent.document.body.matches(P === 'learn' ? '.L,.S' : '.N,.Q,.S') && parent.document.body.matches('.L,.N,.Q'); } catch (e) { return false; } };
  /* 主色：和 glass.js 的 tone() 一樣（紙本是朱紅印章） */
  const hue = () => { const k = H.dataset.lk || '', d = H.classList.contains('gdK'), v = (k === 'paper' ? '#b8452f' : k ? getComputedStyle(H).getPropertyValue('--gdLn').trim() : d ? '#d9b873' : '#b98d3c'), m = /^#(\w{6})/.exec(v), c = m ? [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16)) : [185, 141, 60]; H.style.setProperty('--lqP', `rgb(${c})`); H.style.setProperty('--lqM', k || d ? `rgb(${c})` : '#1d1a15'); if (k || d) { H.style.setProperty('--lqMb', 'radial-gradient(95% 85% at 50% 104%,color-mix(in srgb,var(--lqM) 74%,transparent),color-mix(in srgb,var(--lqM) 38%,transparent) 52%,color-mix(in srgb,var(--lqM) 11%,transparent))'); H.style.setProperty('--lqMt', `rgb(${c.map(v => Math.round(d ? v + (255 - v) * .5 : v * .42))})`); } else for (const q of ['--lqMb', '--lqMt']) H.style.removeProperty(q); H.style.setProperty('--lqMo', k || d ? (c[0] * .3 + c[1] * .59 + c[2] * .11 > 163 ? '#1c1710' : '#ffffff') : '#f3e3bd'); H.style.setProperty('--lqOn', c[0] * .3 + c[1] * .59 + c[2] * .11 > 163 ? '#1c1710' : '#ffffff'); };
  let hk = ''; const re = () => { if (wait && !boot()) { wait = false; near([...todo]); eye(); } if (hid()) return; const k = H.classList.contains('gdK') + (H.dataset.lk || '') + H.classList.contains('gd'); if (k !== hk) { hk = k; hue(); if (boot()) near([...document.querySelectorAll('[data-lq]')]); else { todo.clear(); fits(document.querySelectorAll('[data-lq]')); } } }; new MutationObserver(re).observe(H, { attributes: true, attributeFilter: ['class', 'data-lk'] });
  /* 開啟畫面還蓋著：大小還會再變，先記下來，揭幕那一刻一次算好 */
  const boot = () => H.classList.contains('ntBoot') && !H.classList.contains('ntBootOut'); let wait = false;
  function near(l) { if (boot()) { for (const e of l) todo.add(e); wait = true; return; } const a = l.filter(e => e.offsetWidth), s = a.map(show); fits(a.filter((e, i) => s[i])); a.forEach((e, i) => s[i] ? todo.delete(e) : todo.add(e)); lazy(); }
  /* 1/1：剛開啟時，收起來的面板、設定也每個都算一張折射圖，揭幕要等它們。現在看得到的先算，看不到的等閒下來再一個一個算；
     還沒輪到就被打開的，出現前（eye）先補 */
  const todo = new Set(); let ti = 0; const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 6000 }) : f => setTimeout(f, 200), lazy = () => { if (!ti && todo.size) ti = 1, idle(() => { ti = 0; if (boot()) return void setTimeout(lazy, 300); const e = todo.values().next().value; todo.delete(e); if (e && e.isConnected) fit(e); lazy(); }); };
  const ro = new ResizeObserver(l => { l = l.map(q => q.target); if (boot()) return near(l); for (const e of l) todo.delete(e); fits(l); });
  const INP = SET.filter(q => q[0] === 'panel').map(q => q[1]).join();   /* 面板裡面的鍵不再掛濾鏡（玻璃不疊玻璃） */
  const scan = () => { const see = (e, k) => { e.dataset.lq = k; ro.observe(e, { box: 'border-box' }); }; for (const [k, s] of SET) document.querySelectorAll(s).forEach(e => { if (e.dataset.lq) return; if (k === 'fld') { e.dataset.lqF = '1'; return see(e, 'in'); } const n = INP && k !== 'panel' && k !== 'bead' && e.parentElement && (e.parentElement.closest(INP) || k !== 'bar' && e.parentElement.closest('[data-lq=bar],[data-lq=panel]')); if (n && k === 'main') e.dataset.lqN = '1'; see(e, n && k !== 'main' ? 'in' : k); }); };
  /* 看不到的（收起來的選單、設定）不掛濾鏡：透明度 0 瀏覽器照樣每格算，上課時會從每秒 60 格掉到 18 格。
     有人點、有東西開始動、換 class 時盯一下子，其他時間一秒看一次 */
  let till = 0, vr = 0, vn = 0; const show = e => { if (!e.offsetWidth) return false; for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden' && q === e || +c.opacity < .01) return false; } return true; };
  const eyes = () => [...document.querySelectorAll('[data-lq]:not([data-lq=in],[data-lq-n])')].map(e => [e, show(e)]).filter(([e, v]) => v !== 'lqV' in e.dataset), eye = () => { if (boot()) return; const l = eyes(); if (!l.length) return; if (todo.size) { const n = l.filter(q => q[1]).map(q => q[0]), a = [...todo].filter(t => n.some(q => q.contains(t))); for (const t of a) todo.delete(t); fits(a); } for (const [e, v] of l) v ? e.dataset.lqV = '1' : delete e.dataset.lqV; };
  /* 動完之後，看得到的玻璃整片重畫一次：別的東西疊上來又離開，也可能只重畫到玻璃的一角，留下抓到舊畫面的痕跡 */
  const whole = () => { const l = document.querySelectorAll('[data-lq-v]:is([data-lq=key],[data-lq=bar],[data-lq=main])'); if (!l.length) return; for (const e of l) e.dataset.lqH = '1'; requestAnimationFrame(() => requestAnimationFrame(() => { for (const e of l) delete e.dataset.lqH; })); };
  const step = () => { vr = 0; if (!(vn++ % 2)) eye(); if (performance.now() < till) vr = requestAnimationFrame(step); else whole(); }, wake = (ms = 700) => { if (hid()) return; till = Math.max(till, performance.now() + ms); if (!vr && !document.hidden) { vn = 0; vr = requestAnimationFrame(step); } };
  re();
  for (const k of ['pointerdown', 'pointerup', 'keydown', 'transitionrun']) addEventListener(k, e => { if (k === 'transitionrun' && e.target.closest && e.target.closest('.v15wv,.uxR,.lnGl')) return; wake(); }, { capture: true, passive: true });   /* 語音鍵裡的音條整堂課都在動，跟玻璃出不出現無關，不要為它一直盯著 */
  setInterval(() => { if (!document.hidden && !vr && !hid()) eye(); }, 1000);
  if (P !== 'shell') try { let o = hid(); if (parent !== window) new MutationObserver(() => { const v = hid(); if (o && !v) { re(); eye(); wake(); } o = v; }).observe(parent.document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
  if (P !== 'notes') {
    const of = t => { const b = t && t.closest && t.closest('#settings label,#dnT,#pgT'); return b && b.querySelector(SWS); }, up = (e, on) => { clearTimeout(e._lq); if (on) { if (!e.style.getPropertyValue('--lqf')) e.style.setProperty('--lqf', `url(#${filter(27, 22, 11, 'bead', 0)})`); e.classList.add('lqOn'); } };
    let cur = null; const off = () => { const e = cur; cur = null; if (e) e._lq = setTimeout(() => e.classList.remove('lqOn'), 300); };
    addEventListener('pointerdown', e => { const s = !e.button && of(e.target); if (s && !s.disabled) { off(); up(cur = s, 1); } }, { capture: true, passive: true }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, off, { capture: true, passive: true });
    addEventListener('change', e => { if (!cur && e.target.matches && e.target.matches(SWS) && !e.target.classList.contains('lqOn')) { up(cur = e.target, 1); off(); } }, true);   /* 鍵盤 */
  }
  { const sp = w => ({ x: 0, v: 0, t: 0, go(dt) { const d = this.x - this.t, e = Math.exp(-w * dt), q = this.v + w * d; this.x = this.t + (d + q * dt) * e; this.v = (this.v - w * q * dt) * e; if (Math.abs(this.x - this.t) < .05 && Math.abs(this.v) < 1) { this.x = this.t; this.v = 0; return false; } return true; } }), calm = matchMedia('(prefers-reduced-motion:reduce)');
    const ride = n => { n.classList.add('lqRd'); const mk = c => { const e = document.createElement('i'); e.className = c; e.setAttribute('aria-hidden', 'true'); e.dataset.moGhost = e.dataset.nqGhost = '1'; return e; }, C = mk('lqRc'), L = mk('lqRl'), Y = sp(17), U = sp(15); let b = null, raf = 0, last = 0, held = 0, fid = '';
      const draw = () => { if (!b) return; const u = U.x, g = 5 * u; for (const [e, m] of [[C, 0], [L, g]]) { e.style.width = b.w + 2 * m + 'px'; e.style.height = b.h + 2 * m + 'px'; e.style.borderRadius = b.r + m + 'px'; e.style.transform = `translate(${b.x - m}px,${Y.x - m}px)`; } C.style.opacity = u > .01 ? 0 : 1; L.style.setProperty('--lqG', (1 - u).toFixed(3)); L.style.visibility = u > .01 ? 'visible' : 'hidden'; };
      const tick = t => { const dt = Math.min(.032, Math.max(.001, (t - last) / 1000)); last = t; let go = Y.go(dt); if (!held && Math.abs(Y.x - Y.t) < 3) U.t = 0; go = U.go(dt) || go; draw(); raf = go || held ? requestAnimationFrame(tick) : 0; }, run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      const box = e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight, r: Math.min(e.offsetHeight / 2, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0) });
      const to = (e, jump) => { if (!e || !e.offsetWidth) { C.style.opacity = 0; return; } const first = !b; b = box(e); Y.t = b.y; const w = b.w + 10, h = b.h + 10, k = w + ',' + h; if (fid !== k) { fid = k; L.style.setProperty('--lqf', `url(#${filter(w, h, Math.round(b.r + 5), 'bead', 0)})`); } L.style.setProperty('--lqR', rim(b.r + 5, dark(n), .9)); if (first || jump || calm.matches) { Y.x = Y.t; Y.v = 0; draw(); } else { if (Math.abs(Y.x - Y.t) > 3) U.t = 1; run(); } };
      const sync = j => { if (C.parentElement !== n) n.append(C, L); if (!held) to(n.querySelector(':scope>button.on'), j); };
      n.addEventListener('pointerdown', e => { const q = !e.button && e.pointerType !== 'touch' && e.target.closest('button'); if (!q || q.parentElement !== n || calm.matches || !b) return; held = 1; U.t = 1; to(q); run(); }, { passive: true }); const up = () => { if (held) { held = 0; setTimeout(sync, 60); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
      new MutationObserver(() => sync()).observe(n, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); new ResizeObserver(() => { if (!raf) sync(1); }).observe(n); sync(1); };
    const Q = { notes: '#nfFolders', learn: '#lnSetNav' }[P]; window.__lqRide = () => { if (Q) document.querySelectorAll(Q).forEach(n => { if (!n.classList.contains('lqRd') && n.querySelector(':scope>button')) ride(n); }); }; }
  let tm = 0; const soon = () => { if (!tm) tm = setTimeout(() => { tm = 0; scan(); if (H.classList.contains('ntBoot')) setTimeout(soon, 1500); else window.__lqRide(); wake(300); }, 120); };
  const go = () => { if (P === 'shell') { const n = document.getElementById('nav'), i = document.createElement('i'); if (n) { i.className = 'lqB'; i.setAttribute('aria-hidden', 'true'); n.prepend(i); } } scan(); wake(1500); const cl = new MutationObserver(() => wake()); cl.observe(H, { attributes: true, attributeFilter: ['class'] }); cl.observe(document.body, { attributes: true, attributeFilter: ['class'] }); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); }; document.body ? go() : addEventListener('DOMContentLoaded', go);
  /* ---------- 切換列：照定案樣本（12/30 19:30 Richard：「玻璃劃過去它就變成黃色，然後一點的時候它可能就會放大」「可以沿用」） ----------
     疊兩層一樣的字：灰的在玻璃外面，金色的在玻璃裡面放大一點（字直接放大才清楚，用濾鏡彎會變鋸齒）；玻璃彎的是後面的畫面。只在動的時候才畫；真的按鍵不動，照樣點得到 */
  if (P === 'shell') addEventListener('DOMContentLoaded', () => {
    const nav = document.getElementById('nav'), sg = document.getElementById('segi'), fo = document.getElementById('bFolder'); if (!nav || !sg || !fo) return; const mk = c => { const e = document.createElement('i'); e.className = c; e.setAttribute('aria-hidden', 'true'); return e; }, cap = mk('lqP'), gray = mk('lqG'), gold = mk('lqG g'), L = mk('lqL'); nav.append(cap, gray, gold, L);
    const calm = matchMedia('(prefers-reduced-motion:reduce)'), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t; const keys = () => [fo, ...document.querySelectorAll('#seg button')].filter(e => e.offsetWidth);
    /* 不彈的彈簧（臨界阻尼） */
    const sp = (x, w) => ({ x, v: 0, t: x, w, go(d) { const a = this.x - this.t, b = this.v + this.w * a, e = Math.exp(-this.w * d); this.x = this.t + (a + b * d) * e; this.v = (this.v - this.w * b * d) * e; if (Math.abs(this.x - this.t) < .004 * (this.w > 16 ? 10 : 1) && Math.abs(this.v) < .1) { this.x = this.t; this.v = 0; } return this.x !== this.t; } });
    const X0 = sp(0, 17), W0 = sp(80, 17), U0 = sp(0, 15); let B = [], N = { w: 0, h: 0 }, raf = 0, last = 0, d = null, dk = '', box = [0, 0], node = null, S0 = 0;
    const fill = l => { l.textContent = ''; for (const b of B) { const s = document.createElement('span'); if (b.e === fo) s.className = 'ic0'; s.style.cssText = `left:${b.x - b.w / 2}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;font:${getComputedStyle(b.e).font};letter-spacing:${getComputedStyle(b.e).letterSpacing}`; for (const c of b.e.childNodes) s.append(c.cloneNode(true)); l.append(s); } };
    const meas = () => { const o = nav.getBoundingClientRect(), k = keys().map(e => { const r = e.getBoundingClientRect(); return { e, x: r.left - o.left - nav.clientLeft + r.width / 2, y: r.top - o.top - nav.clientTop, w: r.width, h: r.height }; }), id = k.map(b => [b.x, b.y, b.w].map(Math.round)).join(); N = { w: o.width, h: o.height }; if (id !== dk) { dk = id; B = k; fill(gray); fill(gold); } else B.forEach((b, i) => { b.e = k[i].e; }); };
    /* 現在選在哪：外框的 segPos() 會寫在 #segi 上 */
    const target = () => { const m = new DOMMatrix(sg.style.transform || 'none').m41 + document.getElementById('seg').offsetLeft, w = parseFloat(sg.style.width) || sg.offsetWidth; return [m + w / 2, w]; };
    const near = x => B.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a, B[0]);
    const wide = x => { for (let i = 1; i < B.length; i++) if (x < B[i].x) { const a = B[i - 1], b = B[i]; return mix(a.w, b.w, clamp((x - a.x) / (b.x - a.x), 0, 1)); } return B.length ? B[B.length - 1].w : 80; };
    const size = w => { w = Math.round(w + 18); const h = Math.round(B[0].h + 22); if (box[0] === w && box[1] === h) return; box = [w, h]; L.style.width = w + 'px'; L.style.height = h + 'px'; const id = filter(w, h, h / 2, 'bead', 0); L.style.setProperty('--lqf', `url(#${id})`); L.dataset.lqId = id; L.style.setProperty('--lqR', rim(h / 2, dark(nav), .9)); node = [...document.querySelectorAll(`#${id} feDisplacementMap`)]; S0 = node.map(n => +(n.dataset.s || (n.dataset.s = n.getAttribute('scale')))); };
    const draw = () => { if (!B.length) return; const u = U0.x, w = W0.x, h = B[0].h, y = B[0].y + h / 2, x = X0.x, R = h / 2; cap.style.width = w + 'px'; cap.style.height = h + 'px'; cap.style.borderRadius = R + 'px'; cap.style.transform = `translate(${x - w / 2}px,${B[0].y}px)`; cap.style.opacity = u > .01 ? 0 : 1; L.style.setProperty('--lqG', (1 - u).toFixed(3));
      const mv = u > .01; if (!mv && nav.classList.contains('lqMv')) { nav.classList.add('lqEd'); clearTimeout(nav.__ed); nav.__ed = setTimeout(() => nav.classList.remove('lqEd'), 120); } nav.classList.toggle('lqMv', mv); const bar = nav.querySelector(':scope>.lqB'); if (!mv) { if (bar) bar.style.clipPath = ''; return; } const lw = w + 18 * u, lh = h + 22 * u, sx = lw / box[0], sy = lh / box[1], r = lh / 2; L.style.transform = `translate(${x - box[0] / 2}px,${y - box[1] / 2}px) scale(${sx.toFixed(4)},${sy.toFixed(4)})`; L.style.borderRadius = `${(r / sx).toFixed(1)}px/${(r / sy).toFixed(1)}px`; L.style.opacity = 1; { const z = Math.round(u * 10) / 10; if (node.z !== z) { node.z = z; node.forEach((n, i) => n.setAttribute('scale', (S0[i] * z).toFixed(2))); } }   /* 改一次濾鏡就要整張重算，分十段就看不出來 */
      const a = x - lw / 2, b = x + lw / 2, t = y - lh / 2, q = y + lh / 2, p = `M${a + r} ${t}H${b - r}A${r} ${r} 0 0 1 ${b - r} ${q}H${a + r}A${r} ${r} 0 0 1 ${a + r} ${t}Z`, m = 1 + .13 * u, gw = lw / 2 / m - 1, gh = lh / 2 / m - 1, G = Math.min(gw, gh); gold.style.transformOrigin = `${x}px ${y}px`; gold.style.transform = `scale(${m})`; gold.style.clipPath = `path("M${x - gw + G} ${y - gh}H${x + gw - G}A${G} ${G} 0 0 1 ${x + gw - G} ${y + gh}H${x - gw + G}A${G} ${G} 0 0 1 ${x - gw + G} ${y - gh}Z")`; gray.style.clipPath = `path(evenodd,"M-40 -40H${N.w + 40}V${N.h + 40}H-40Z${p}")`; if (bar) bar.style.clipPath = gray.style.clipPath;   /* 透鏡蓋住的那一段切換列挖掉，不然它的上下邊會穿過透鏡，變成兩層框 */ };
    const tick = t => { const dt = Math.min(.032, Math.max(.001, (t - last) / 1000)); last = t; let go = X0.go(dt); go = W0.go(dt) || go; if (!d && Math.abs(X0.x - X0.t) < 3) U0.t = 0; go = U0.go(dt) || go; draw(); raf = go || d ? requestAnimationFrame(tick) : 0; };
    let got = 0; const ready = () => { if (!box[0] && B.length) size(W0.t); }, run = () => { ready(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }; setTimeout(() => idle(ready), 3000);
    const sync = jump => { meas(); if (!B.length) return; const [x, w] = target(); if (d) return; X0.t = x; W0.t = w; if (jump || !got) { got = 1; X0.x = x; W0.x = w; X0.v = W0.v = 0; if (box[0]) size(w); draw(); } else run(); };   /* 透鏡要滑的時候才用得到，開啟時不先算（1/1） */
    const at = e => { const x = clamp(e.clientX - nav.getBoundingClientRect().left - nav.clientLeft, B[0].x, B[B.length - 1].x); X0.t = x; W0.t = wide(x); };
    nav.addEventListener('pointerdown', e => { const k = e.target.closest && e.target.closest('#bFolder,#seg button'); if (!k || e.button || !H.classList.contains('lqS')) return; meas(); d = { id: e.pointerId, k, x: e.clientX, mv: 0 }; size(near(e.clientX - nav.getBoundingClientRect().left).w); U0.t = calm.matches ? 0 : 1; at(e); run(); }, { passive: true });
    addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; if (!d.mv && Math.abs(e.clientX - d.x) > 5) { d.mv = 1; try { nav.setPointerCapture(d.id); } catch (q) {} } if (d.mv) { at(e); run(); } }, { passive: true });
    let mute = 0; const end = (e, ok) => { if (!d || e.pointerId !== d.id) return; const q = d; d = null; const b = near(X0.t); if (ok && q.mv && b) { mute = performance.now(); X0.t = b.x; W0.t = b.w; b.e.click(); } else if (!ok) sync(); else { const k = B.find(z => z.e === q.k); if (k) { X0.t = k.x; W0.t = k.w; } setTimeout(() => sync(), 500); } run(); };
    addEventListener('pointerup', e => end(e, 1)); addEventListener('pointercancel', e => end(e, 0)); nav.addEventListener('click', e => { if (e.isTrusted && performance.now() - mute < 80) { e.stopPropagation(); e.preventDefault(); } }, true);   /* 拖完放開，瀏覽器自己補的那一下不算 */
    new MutationObserver(() => sync()).observe(sg, { attributes: true, attributeFilter: ['style'] }); addEventListener('resize', () => setTimeout(() => sync(1), 60)); new ResizeObserver(() => { if (!raf) sync(1); }).observe(nav); sync(1); document.fonts && document.fonts.ready.then(() => { dk = ''; sync(1); });
  });
  /* ---------- 後面是亮的還是暗的 ----------
     網頁拿不到畫面的像素，只有「紙」是自己畫的可以量（筆記頁 __ntVeil.lum）；檔案頁、學習頁的底色就是外觀的顏色，不用量。寫字時不量 */
  /* 紙那一頁：回傳量亮度的程式和這個元件在那一頁的位置；-1＝檔案頁蓋著（留著原本的深淺，回來時才不會先黑一下），null＝不是壓在紙上 */
  const seat = e => { try { const r = e.getBoundingClientRect(), b = (x, y) => ({ left: r.left - x, top: r.top - y, width: r.width, height: r.height }); if (P === 'notes') { const f = window.__ntFiles; if (e.closest('#ntFiles') || !window.__ntVeil) return null; if (f && f.shown && f.shown()) return -1; return [window.__ntVeil, b(0, 0), 0]; }
      if (P !== 'shell') return null; const M = document.body, q = M.matches('.S') ? document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find(x => x.tagName === 'IFRAME') : M.matches('.N,.Q') ? document.getElementById('fN') : null;   /* 全畫面時照模式決定，不用等淡入淡出完才看得出是哪一頁 */ if (!q || q.id !== 'fN') return null; const w = q.contentWindow, f = w.__ntFiles; if (f && f.shown && f.shown() || !w.__ntVeil) return null; const o = q.getBoundingClientRect(); return [w.__ntVeil, b(o.left, o.top), o.left]; } catch (x) { return null; } };
  const under = e => { const s = seat(e); return s === -1 || !s ? s : s[0].lum(s[1]); };
  const flip = (c, l, k) => l == null ? k : c ? l > .56 ? 0 : 1 : l < .42 ? 1 : 0, put = (e, n, v) => { if (v == null) { if (n in e.dataset) delete e.dataset[n]; } else if (e.dataset[n] !== v) e.dataset[n] = v; };
  /* 壓在紙邊上的圖示：線條用一段在紙邊那一刀換色的漸層 */
  const SHP = 'path,circle,rect,line,polyline,polygon,ellipse', INKS = ['#1c1a16', '#f3f0ea'], cutSvg = (v, x, a, b) => { v.querySelectorAll(SHP).forEach((q, i) => { let id = q.dataset.lqG0; const cs = getComputedStyle(q), m = q.getScreenCTM(); if (!m) return; if (!id) { const on = ['stroke', 'fill'].filter(k => cs[k] === cs.color); if (!on.length) return; id = 'lqe' + (++no); q.dataset.lqG0 = id; q.dataset.lqG1 = on.join(); } let g = document.getElementById(id); if (!g) { g = el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', y1: 0, y2: 0 }, el('stop', { offset: 0 }), el('stop', { offset: 1 })); cuts().append(g); } const u = (x - m.e) / m.a; g.setAttribute('x1', u - .02); g.setAttribute('x2', u + .02); g.children[0].setAttribute('stop-color', a); g.children[1].setAttribute('stop-color', b); for (const k of q.dataset.lqG1.split(',')) q.style.setProperty(k, `url(#${id})`, 'important'); }); },
    heal = v => v.querySelectorAll('[data-lq-g0]').forEach(q => { const g = document.getElementById(q.dataset.lqG0); g && g.remove(); for (const k of q.dataset.lqG1.split(',')) q.style.removeProperty(k); delete q.dataset.lqG0; delete q.dataset.lqG1; });
  let cg = null; const cuts = () => { if (!cg) { cg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true' }); cg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'; cg.dataset.moGhost = cg.dataset.nqGhost = '1'; H.appendChild(cg); } return cg; };
  const bare = e => { if (!e.__cut) return; e.__cut = 0; for (const q of e.querySelectorAll('[data-lq-t],[data-lq-c],[data-lq-g],svg')) { put(q, 'lqT'); put(q, 'lqC'); put(q, 'lqG'); if (q.localName === 'svg') heal(q); } };
  /* 紙邊從橫列中間切過去：X＝紙邊（畫面座標），兩邊各是什麼深淺 */
  const split = (e, X0, tl, tr) => { e.__cut = 1; put(e, 'lqT'); const L = [...e.querySelectorAll('*')].filter(q => (!(q instanceof SVGElement) || q.localName === 'svg') && !q.matches('.lqL,.lqB')).map(q => { const r = q.getBoundingClientRect(); return r.width ? [q, r, q.localName === 'svg' ? 1 : [...q.childNodes].some(n => n.nodeType === 3 && n.data.trim()) ? 2 : 0] : null; }).filter(Boolean), S = getComputedStyle(H), ln = S.getPropertyValue('--gdLn').trim(), lk = H.dataset.lk, ac = d => lk && d === look() ? ln : d ? '#e6c988' : '#94691a'; if (lk) H.style.setProperty('--lqLn', ln);
    for (const [q, r, k] of L) { const c = X0 > r.left + 2 && X0 < r.right - 2, n = X0 > r.left + r.width / 2 ? tl : tr; put(q, 'lqT', n ? 'd' : 'l'); const on = c && k && q.closest('.on,.lqG.g'), pick = d => on ? ac(d) : INKS[d]; put(q, 'lqC', c && k ? '1' : null); put(q, 'lqG', c && !k ? '1' : null); if (k === 1) c ? cutSvg(q, X0, pick(tl), pick(tr)) : heal(q); else if (c && k) { q.style.setProperty('--lqCx', (X0 - r.left).toFixed(1) + 'px'); q.style.setProperty('--lqC1', pick(tl)); q.style.setProperty('--lqC2', pick(tr)); } } };
  /* 面板後面那張紙是亮是暗：一直記著，面板一打開就是對的 */
  const sheet = () => { let V = null; try { const w = P === 'notes' ? window : document.body.matches('.N,.Q,.S') ? document.getElementById('fN').contentWindow : null, f = w && w.__ntFiles; V = w && !(f && f.shown && f.shown()) && w.__ntVeil; } catch (e) {} const x = V && V.side, l = x ? V.lum({ left: Math.max(0, x[0]) + 4, top: innerHeight * .2, width: Math.max(8, Math.min(innerWidth, x[1]) - Math.max(0, x[0]) - 8), height: innerHeight * .6 }) : null; if (l == null) { if (P === 'shell') put(H, 'lqP'); return; } put(H, 'lqP', flip(H.dataset.lqP ? H.dataset.lqP === 'd' ? 1 : 0 : look(), l, 0) ? 'd' : 'l'); };
  const TN = { shell: '#nav', notes: 'main > nav[aria-label="工具列"],main > div.glass.solid:has(> button[aria-label="頁面總覽"]),#nqImgBar,#nqSw,._dock_l4mik_1 form,#nqWelcome' }[P], tones = () => { if (!TN || document.hidden || hid()) return; sheet(); document.querySelectorAll(TN).forEach(e => { if (!e.offsetWidth) return; const s = seat(e); if (s === -1) return; const k = look(), c = e.__tp ?? k; let l = null;
      if (s) { const [V, b, ox] = s, sd = V.side, x = sd.find(x => x > b.left + 5 && x < b.left + b.width - 5); if (x != null) { const a = Math.max(b.left, sd[0]), z = Math.min(b.left + b.width, sd[1]), p = V.lum({ left: a, top: b.top, width: z - a, height: b.height }); if (p == null) return; const n = flip(c, p, k), w = V.desk < .5 ? 1 : 0; if (n !== w) { e.__tp = n; split(e, x + ox, x === sd[0] ? w : n, x === sd[0] ? n : w); return; } } l = V.lum(b); }
      bare(e); const n = e.__tp = flip(c, l, k), v = n === k ? undefined : n ? 'd' : 'l'; if (v === e.dataset.lqT) return; put(e, 'lqT', v); fits([e, ...e.querySelectorAll('[data-lq]')].filter(q => q.dataset.lq)); });
    if (P === 'notes') document.querySelectorAll('[data-lq]:is([data-lq=main],[data-lq=key],[data-lq=bar])').forEach(e => { if (!e.offsetWidth || e.closest('#ntFiles')) return; const w = look() && (under(e) || 0) > .5; if (w !== 'lqW' in e.dataset) w ? e.dataset.lqW = '1' : delete e.dataset.lqW; }); };   /* 深色外觀的濃影子壓在白紙上像髒掉（12/31 Richard）：底下是亮的就用淡影子 */
  if (P === 'shell') addEventListener('DOMContentLoaded', () => { let n = 0, t = 0; const go = () => { tones(); t = --n > 0 ? setTimeout(go, 70) : 0; }, fast = () => { n = 9; if (!t) t = setTimeout(go, 0); }; new MutationObserver(fast).observe(document.body, { attributes: true, attributeFilter: ['class'] }); const g = document.getElementById('segi'); if (g) new MutationObserver(fast).observe(g, { attributes: true, attributeFilter: ['style'] }); });   /* 換頁時馬上看底下是亮是暗 */
  if (TN) { setInterval(tones, 450); addEventListener('DOMContentLoaded', () => setTimeout(tones, 900)); }
  /* 視窗沒在用：影子收淺，玻璃退後 */
  { const top = () => { try { return window.top.document; } catch (e) { return document; } }, f = () => setTimeout(() => H.classList.toggle('lqAway', !top().hasFocus()), 60); for (const k of ['focus', 'blur']) addEventListener(k, f); }
  window.__ntLens = { scan, tones, wake: e => { if (e) e.dataset.lqV = '1'; wake(); }, bars: () => P === 'notes' && !sm() && H.classList.contains('lqS'), nav: () => P === 'shell' && !sm() && H.classList.contains('lqS'), off() { H.classList.remove('lqS'); }, get on() { return H.classList.contains('lqS'); } };
})();

