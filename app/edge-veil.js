/* 紙的上下緣：Vision Pro 那種化開（12/28 Richard：「模糊是希望有 vision pro 效果」「漸層與元件交互質感作用」「不要過於凸顯」「我說的漸層是黑或是白的那種上下的」）
   10:27 他說「一層一層、奇怪的跳動、沒有質感」。根因：
     一層一層＝以前用三張糊度不同的圖疊起來，交界看得到三個影子。現在只有一張，每個點自己有一個糊度，從 0 連續變大。
     跳動＝以前捲動時隔一格才畫（糊的比紙慢一格），又一次縮成四分之一，細筆畫時有時無。現在每一格都跟紙一起畫，原尺寸抓下來再一級一級濾過縮小。
   做法：把紙的上下兩段抓成一張小圖，交給顯示卡（WebGL）縮成一串越來越小的圖，每個點依糊度在相鄰兩級之間平滑取色。不用 backdrop-filter（寫字時每格都要重算）。
   糊度＝離上下邊多近＋離按鍵多近，合成同一個場，所以按鍵周圍和上下緣是連著的，不會各是一圈。
   顏色：越糊越飽和一點（墨水自己暈開），加一點點看不見的細粒子，漸層才不會出現色帶。紙的上下邊往紙裡面化；左右邊照樣筆直清楚（他說左右不加），紙的亮度不會漏到深色桌面（變一團白光，他不要）。
   寫字：按鍵和化開都維持原樣，不重畫、不變淡（10:11 他說的）。筆畫進來時，只有筆附近那一段讓開，模糊和漸層一起退，字才看得到、顏色才對；停筆 4 秒再慢慢合起來。
     以前看事件是不是落在畫布上，筆從紙中間畫進來時事件其實落在外層（引擎抓住了筆），所以沒有讓開，筆跡像被切斷（18:31 他說的）。
   黑或白的漸層也由這裡畫，曲線和 notes-ui.js #lnEd 一樣（那邊是還沒畫好、或沒有 WebGL 時用的）。關掉：localStorage nt_glass=0。測試 node app/test/edgeveil.js */
(() => {
  'use strict';
  { const X = 'html.lqN:not(#_#_#_#_#_#_#_#_)', st = document.createElement('style'); st.textContent = `${X} main > nav[aria-label="工具列"],${X} main > div.glass.solid:has(> button[aria-label="頁面總覽"]){background:none!important;box-shadow:none!important;border-color:transparent!important}${X} #nqAI{background:none!important;box-shadow:none!important;color:var(--lqOn)!important;outline:0!important}`; document.head.appendChild(st); }
  const D = document, H = D.documentElement, edg = window.__lnEdge; if (!edg) return; try { if (localStorage.getItem('nt_glass') === '0') return; } catch (e) {}
  /* 橫拿的螢幕矮，同樣的高度看起來佔很多：範圍收到七成、糊度也低一點（12/28 18:27 Richard：橫版太明顯，直版還好）。12/30 他說整體再不要那麼糊、但還是要有：糊度直拿 1→.68、橫拿 .7→.46，範圍不變，所以變化更緩、銜接更順。黑或白的漸層同一個比例，要和 notes-ui.js 的 lnW 一樣 */
  let TOP = 136, BOT = 108, HALO = 30, GAIN = 1, GT = 116, GB = 92; const fit = () => { const w = edg.classList.contains('lnW'); [TOP, BOT, HALO, GAIN, GT, GB] = w ? [94, 76, 18, .46, 84, 66] : [136, 108, 30, .68, 116, 92]; return w; };
  const MORE = 48, N = 5, PN = 8;   /* 上下各多高；多抓一段才糊得到邊；按鍵外面多寬；縮幾級；最多幾顆按鍵 */
  const cv = D.createElement('canvas'), src = D.createElement('canvas'), sx = src.getContext('2d'); cv.className = 'vb'; cv.dataset.nqGhost = cv.dataset.moGhost = '1';
  const ed = () => { try { return window.__hnqEditor(); } catch (e) { return null; } }, now = () => performance.now();
  let W = 0, V = 0, DP = 1, lk = null, E = null, pills = [], aim = [], hT = 0, hB = 0, stale = true, penT = -1e9, tm = 0, mv = 0, G = null, rev = 0; const bgE = [null, null];   /* 上、下兩端自己的顏色（紙和外觀相反時才有） */

  /* ---- 顯示卡 ---- */
  const VS = 'attribute vec2 a;varying vec2 u;void main(){u=a*.5+.5;gl_Position=vec4(a,0.,1.);}', P = 'precision highp float;varying vec2 u;';
  /* 縮一半：先糊再縮（1331 的濾波，四次取樣就夠），細筆畫移動時亮度不會忽明忽暗 */
  const DOWN = P + 'uniform sampler2D s;uniform vec2 d;void main(){gl_FragColor=(texture2D(s,u+d)+texture2D(s,u-d)+texture2D(s,u+vec2(d.x,-d.y))+texture2D(s,u+vec2(-d.x,d.y)))*.25;}';
  /* 筆附近讓開的那一段：o＝左、右、讓開多少 */
  const HOLE = 'uniform vec3 o;float hole(float x){vec2 q=clamp(vec2(x-o.x+120.,o.y+120.-x)/120.,0.,1.);q=q*q*(3.-2.*q);return o.z*q.x*q.y;}';
  /* 化開：每個點依糊度在相鄰兩級之間平滑取色。只算一半大小（本來就是糊的，看不出來，省四分之三），糊度本身放在透明度那一格 */
  const MIX = P + `uniform sampler2D ${Array.from({ length: N }, (_, i) => 's' + (i + 1))};uniform vec2 v;uniform float a0,y0,sh,oh,eT,eB,ha,ga;${HOLE}uniform vec3 bg;uniform vec4 p[${PN}];uniform float r[${PN}];
    vec4 cub(sampler2D s,vec2 t,vec2 n){vec2 q=t*n-.5,f=fract(q),i=q-f,g=1.-f,w0=g*g*g/6.,w1=2./3.-.5*f*f*(2.-f),w2=2./3.-.5*g*g*(2.-g),w3=f*f*f/6.,a=w0+w1,b=w2+w3;vec2 A=(i-.5+w1/a)/n,B=(i+1.5+w3/b)/n;return (texture2D(s,A)*a.x+texture2D(s,vec2(B.x,A.y))*b.x)*a.y+(texture2D(s,vec2(A.x,B.y))*a.x+texture2D(s,B)*b.x)*b.y;}
    float ease(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}
    void main(){vec2 c=vec2(u.x*v.x,y0+u.y*oh),t=vec2(u.x,(c.y-a0)/sh);
      float e=ease(max(1.-c.y/eT,1.-(v.y-c.y)/eB)),k=1.;
      for(int i=0;i<${PN};i++){if(p[i].z<1.)break;vec2 h=p[i].zw*.5,q=abs(c-p[i].xy-h)-h+r[i];float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r[i];k*=1.-.5*ease(1.-max(d,0.)/ha);}
      float f=(1.-(1.-e)*k)*ga*(1.-hole(c.x));if(f<.002){gl_FragColor=vec4(bg,0.);return;}
      float l=max(1.,pow(f,.8)*${N}.);vec2 n=vec2(v.x,sh);vec4 z=vec4(0.);
      ${Array.from({ length: N }, (_, i) => `{float w=max(0.,1.-abs(l-${i + 1}.));if(w>0.)z+=w*cub(s${i + 1},t,floor(n/${2 ** (i + 1)}.+.5));}`).join('')}
      float m=z.a;vec3 col=z.rgb/max(m,.004);col=clamp(mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.+.22*f),0.,1.);
      gl_FragColor=vec4(mix(bg,col,ease((m-.5)*2.)),f);}`;
  /* 上畫面：剛開始糊的那一小段和原尺寸的紙接起來，外面照紙的形狀切齊 */
  const OUT = P + `uniform sampler2D s,h;uniform float a0,y0,sh,oh;uniform vec2 pg;uniform vec3 bg;uniform float gh,vh,dp,cl;${HOLE}void main(){vec4 b=texture2D(h,vec2(u.x,1.-u.y));float y=y0+(1.-u.y)*oh,g=pow(clamp(1.-(y0>0.?vh-y:y)/gh,0.,1.),2.4)*(1.-.5*hole(gl_FragCoord.x/dp));g*=mix(1.,clamp(gl_FragCoord.x-pg.x*dp+.5,0.,1.)*clamp(pg.y*dp-gl_FragCoord.x+.5,0.,1.),cl);
      vec4 q=texture2D(s,vec2(u.x,(y0+(1.-u.y)*oh-a0)/sh));float l=pow(b.a,.8)*${N}.,al=b.a<.003?0.:q.a*smoothstep(0.,.5,l)*clamp(gl_FragCoord.x-pg.x*dp+.5,0.,1.)*clamp(pg.y*dp-gl_FragCoord.x+.5,0.,1.);vec3 col=mix(q.rgb/max(q.a,.004),b.rgb,min(l,1.));
      col+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*(1.+2.*b.a)/255.;gl_FragColor=vec4(clamp(col,0.,1.)*al*(1.-g)+bg*g,al*(1.-g)+g);}`;
  /* 液態玻璃的按鍵（12/30，光學在 glass.js）：紙的那一小段已經抓在顯示卡上，按鍵範圍直接拿它折射，不必再抓一次，捲動時也不多傳任何東西。
     s0 是原尺寸，s1～s3 一級比一級糊：靠邊用清楚的（看得到線彎進來），中間用糊的（字才讀得到）。q.w＝這一顆有沒有顏色（AI 圓鍵） */
  const OPT = window.__ntOpt, GLASS = OPT && 'precision highp float;varying vec2 u;' + `uniform sampler2D s0,s1,s2,s3;uniform vec4 bx,r,q;uniform vec2 pg;uniform float vw,a0,sh,dp,dk,ed;uniform vec3 bg,tn,pr;${OPT}
    vec4 at(vec2 p,float l){vec2 t=vec2(p.x/vw,(p.y-a0)/sh);vec4 c=l<1.?mix(texture2D(s0,t),texture2D(s1,t),l):l<2.?mix(texture2D(s1,t),texture2D(s2,t),l-1.):mix(texture2D(s2,t),texture2D(s3,t),min(l-2.,1.));float w=.5/dp+exp2(l)*.8-.8,k=smoothstep(-w,w,p.x-pg.x)*smoothstep(-w,w,pg.y-p.x);return vec4(c.rgb*k+bg*(1.-c.a*k),1.);}
    void main(){vec2 p=bx.xy+vec2(u.x,1.-u.y)*bx.zw;float d=rb(p,r,q.x),s=rb(p-vec2(0.,6.),r,q.x),al=q.z,cv=clamp(.5-d*dp,0.,1.),h=(d>-1.?mix(.46,.12,smoothstep(.1,.5,dot(at(p,2.6).rgb,vec3(.2126,.7152,.0722)))):0.)*(.72*exp(-pow(max(s,0.)/17.,2.)*2.2)+.28*exp(-max(d,0.)/2.2));
      if(cv<=0.){gl_FragColor=vec4(0.,0.,0.,h*al*(1.-smoothstep(24.,32.,d)));return;}
      vec2 e=vec2(.6,0.),g=vec2(rb(p+e.xy,r,q.x)-rb(p-e.xy,r,q.x),rb(p+e.yx,r,q.x)-rb(p-e.yx,r,q.x));g=length(g)>1e-4?normalize(g):vec2(0.);
      float b=min(19.,r.w*.98),v=1.-clamp(-d/b,0.,1.),m=bend(v,b,17.),l=mix(.9,.0,smoothstep(.05,.7,v));vec3 c=m>.4?vec3(at(p-g*m*.945,l).r,at(p-g*m,l).g,at(p-g*m*1.055,l).b):at(p,l).rgb;
      float L=dot(c,vec3(.2126,.7152,.0722)),f=v*v*v*v,hi=shine(g);c=clamp(mix(vec3(L),c,1.5),0.,1.);c=mix(c,tn,clamp(mix(mix(.18,.26,dk),mix(.06,.12,dk),v)+.5*(1.-smoothstep(mix(.2,.7,q.y),mix(.8,1.25,q.y),v))*abs(L-dot(tn,vec3(.333)))+.34*q.y*(1.-.45*smoothstep(.5,1.,v)),0.,1.));
      if(q.w>.5)c=mix(c,pr*(.99+.05*f),mix(.74,.46,smoothstep(.2,.95,v)));
      c*=1.-(1.-dk*.6)*.18*exp(-pow((d+.2)/.8,2.))*(1.-.6*hi);c*=1.-mix(.10,.16,dk)*f*(1.-hi);c+=smoothstep(-1.55,-.35,d)*hi*mix(.68,.56,dk)+exp(d/3.2)*hi*mix(.06,.08,dk);
      gl_FragColor=vec4(clamp(c,0.,1.)*cv,cv+h*(1.-cv))*al;}`;
  function boot() {
    const g = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!g) return null;
    const pr = fs => { const o = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) console.warn('veil', g.getShaderInfoLog(h)); g.attachShader(o, h); } g.bindAttribLocation(o, 0, 'a'); g.linkProgram(o); return g.getProgramParameter(o, g.LINK_STATUS) ? { o, l: new Proxy({}, { get: (c, k) => k in c ? c[k] : (c[k] = g.getUniformLocation(o, k)) }) } : null; };
    const down = pr(DOWN), mix = pr(MIX), out = pr(OUT), gls = GLASS ? pr(GLASS) : null; if (!down || !mix || !out) return null;
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.disable(g.BLEND); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const chain = () => Array.from({ length: N + 1 }, (_, i) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return { t, f: i ? g.createFramebuffer() : null, w: 0, h: 0 }; });
    return { g, down, mix, out, gls, c: [chain(), chain()], h: [chain()[1], chain()[1]], ok: false };
  }
  const span = () => [[0, Math.min(V, hT + MORE), 0, hT], [Math.max(0, V - hB - MORE), Math.min(V, hB + MORE), V - hB, hB]];   /* 抓的起點、高；畫的起點、高 */
  /* 畫進一張小圖（大小變了才重開） */
  function into(b, w, h) { const { g } = G; w = Math.max(1, Math.floor(w + .5)); h = Math.max(1, Math.floor(h + .5)); g.bindFramebuffer(g.FRAMEBUFFER, b.f); if (b.w !== w || b.h !== h) { b.w = w; b.h = h; g.bindTexture(g.TEXTURE_2D, b.t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, b.t, 0); } g.viewport(0, 0, w, h); }
  /* 抓一段進顯示卡，縮成一串 */
  function feed(i, h) {
    const { g, down, c } = G, L = c[i]; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, L[0].t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); L[0].w = W; L[0].h = h; g.useProgram(down.o); g.uniform1i(down.l.s, 0);
    for (let k = 1; k <= N; k++) { const a = L[k - 1], b = L[k]; into(b, W / 2 ** k, h / 2 ** k); g.bindTexture(g.TEXTURE_2D, a.t); g.uniform2f(down.l.d, .75 / a.w, .75 / a.h); g.drawArrays(g.TRIANGLES, 0, 3); }
  }
  const rgb = () => { sx.save(); sx.setTransform(1, 0, 0, 1, 0, 0); sx.fillStyle = '#ddd'; sx.fillStyle = getComputedStyle(H).getPropertyValue('--v5bg').trim() || '#ddd'; const s = sx.fillStyle; sx.restore(); return s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16) / 255) : (s.match(/[\d.]+/g) || [221, 221, 221]).slice(0, 3).map(v => v / 255); };
  const holes = [0, 1].map(() => ({ a: 0, b: 0, ta: 0, tb: 0, v: 0, on: false, t: 0 }));   /* 上、下：現在的左右、要去的左右、讓開多少 */
  let bgc = [.87, .87, .87], side = [0, 9999];   /* 桌面顏色；紙的左右邊在哪裡 */
  function draw() {
    if (!G || !G.ok || G.g.isContextLost()) return; const { g, mix, out, c, h: half } = G, l = mix.l, sp = span(), bind = (k, t) => { g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, t); }, at = (u, i) => { const [a, , y, o] = sp[i]; g.uniform1f(u.a0, a); g.uniform1f(u.y0, y); g.uniform1f(u.sh, c[i][0].h); g.uniform1f(u.oh, o); const q = holes[i]; g.uniform3f(u.o, q.a, q.b, q.v * q.v * (3 - 2 * q.v)); };
    const P4 = new Float32Array(PN * 4), R = new Float32Array(PN); pills.slice(0, PN).forEach((p, i) => { P4.set(p.slice(0, 4), i * 4); R[i] = p[4]; });
    g.activeTexture(g.TEXTURE0); g.useProgram(mix.o); g.uniform4fv(l.p, P4); g.uniform1fv(l.r, R); g.uniform2f(l.v, W, V); g.uniform1f(l.eT, TOP + safe()); g.uniform1f(l.eB, BOT); g.uniform1f(l.ha, HALO); g.uniform1f(l.ga, GAIN); 
    sp.forEach(([, , , o], i) => { g.uniform3fv(l.bg, bgE[i] || bgc); into(half[i], W / 2, o / 2); for (let k = 1; k <= N; k++) { bind(k, c[i][k].t); g.uniform1i(l['s' + k], k); } at(l, i); g.drawArrays(g.TRIANGLES, 0, 3); g.activeTexture(g.TEXTURE0); });
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cv.width, cv.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(out.o); g.uniform1i(out.l.s, 0); g.uniform1i(out.l.h, 1); g.uniform2f(out.l.pg, side[0], side[1]); g.uniform1f(out.l.vh, V);  g.uniform1f(out.l.dp, DP);
    sp.forEach(([, , y, o], i) => { g.uniform3fv(out.l.bg, bgE[i] || bgc); g.uniform1f(out.l.cl, bgE[i] ? 1 : 0); bind(0, c[i][0].t); bind(1, half[i].t); g.viewport(0, Math.round((V - y - o) * DP), cv.width, Math.round(o * DP)); at(out.l, i); g.uniform1f(out.l.gh, i ? GB : GT + safe()); g.drawArrays(g.TRIANGLES, 0, 3); }); g.activeTexture(g.TEXTURE0); drops(); edg.classList.add('gl');
  }

  /* 每一顆按鍵畫成玻璃。顏色跟著外觀，和 glass.js 的 tone() 一樣 */
  const rgb6 = v => { const m = /#(\w{6})/.exec(v || ''); return m ? [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16) / 255) : null; };
  const TK = () => ['gd', 'gdK', 'lnDk', 'lnMx'].map(c => H.classList.contains(c) ? 1 : 0).join('') + (H.dataset.lk || '') + (H.dataset.u2look || '');
  function tone() { const s = getComputedStyle(H), k = H.dataset.lk || '', dk = H.classList.contains('gdK') ? 1 : 0, p = k === 'paper' ? rgb6('#b8452f') : k ? rgb6(s.getPropertyValue('--gdLn')) || [.6, .5, .3] : rgb6(dk ? '#d9b873' : '#b98d3c'), t = rgb6(s.getPropertyValue('--gdP').replace(/^.*(#\w{6}).*$/, '$1')) || (dk ? [.11, .11, .11] : [1, 1, 1]); H.style.setProperty('--lqOn', p[0] * .3 + p[1] * .59 + p[2] * .11 > .64 ? '#1c1710' : '#ffffff'); return { key: TK(), dk, pr: p, tn: dk ? t.map(v => v * .8 + .05) : t.map(v => (v + 1) / 2) }; }
  const files = () => { try { return !!window.__ntFiles.shown(); } catch (e) { return false; } }, away = () => { try { return parent !== window && (!parent.document.body.matches('.N,.Q,.S') || files()); } catch (e) { return false; } }, bar = () => { try { return parent !== window && parent.document.body.matches('.N,.Q') && !files() && !(parent.__ntLens && parent.__ntLens.nav && parent.__ntLens.nav()); } catch (e) { return false; } };
  const mine = on => { H.classList.toggle('lqN', on); try { if (parent !== window) parent.document.documentElement.classList.toggle('lqN', on && bar()); } catch (e) {} };
  /* 一半在紙上、一半在桌面的按鍵（紙比螢幕窄時）：0～1，越平均越大。一顆只能有一種字色，所以玻璃多上一點色，兩半的字都讀得到 */
  let slots = []; const cross = p => { let on = 0; for (const z of slots) on += Math.max(0, Math.min(p[0] + p[2], z[0] + z[2]) - Math.max(p[0], z[0])) * Math.max(0, Math.min(p[1] + p[3], z[1] + z[3]) - Math.max(p[1], z[1])); on = Math.min(1, on / (p[2] * p[3])); return Math.min(1, on * (1 - on) * 9); };
  function drops() {
    const { g, gls, c } = G; const pc = window.__ntPace; if (!gls || pc && pc.cheap || !H.classList.contains('gd') || window.__ntLens && window.__ntLens.bars()) { if (lk) { lk = null; mine(false); } return; } if (!lk || lk.key !== TK()) lk = tone(); const l = gls.l, sp = span();
    g.useProgram(gls.o); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); for (let k = 0; k < 4; k++) g.uniform1i(l['s' + k], k); g.uniform1f(l.vw, W); g.uniform1f(l.dp, DP); g.uniform2f(l.pg, side[0], side[1]); g.uniform1f(l.dk, lk.dk); g.uniform3fv(l.bg, bgc); g.uniform3fv(l.tn, lk.tn); g.uniform3fv(l.pr, lk.pr);
    for (let i = 0; i < 2; i++) { let any = false; for (const p of pills) { if ((p[1] + p[3] / 2 < V / 2 ? 0 : 1) !== i || p[3] > 90 && p[2] > 90) continue; if (!any) { any = true; for (let k = 0; k < 4; k++) { g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, c[i][k].t); } g.uniform1f(l.a0, sp[i][0]); g.uniform1f(l.sh, c[i][0].h); }
      const M = 38, x = Math.max(0, p[0] - M), y = Math.max(0, p[1] - M), x1 = Math.min(W, p[0] + p[2] + M), y1 = Math.min(V, p[1] + p[3] + M); if (x1 <= x || y1 <= y) continue; const a = Math.round(x * DP), b = Math.round((V - y1) * DP), w = Math.round((x1 - x) * DP), h = Math.round((y1 - y) * DP);
      g.viewport(a, b, w, h); g.uniform4f(l.bx, a / DP, V - (b + h) / DP, w / DP, h / DP); g.uniform4f(l.r, p[0] + p[2] / 2, p[1] + p[3] / 2, p[2] / 2, p[3] / 2); { const d = (p[7] ?? lk.dk * 100) / 100, a = lk.dk ? [1, 1, 1] : lk.tn, b = lk.dk ? lk.tn : [.075, .075, .085]; g.uniform1f(l.dk, d); g.uniform3f(l.tn, ...a.map((v, i) => v + (b[i] - v) * d)); } g.uniform4f(l.q, p[4], cross(p), (p[5] ?? 100) / 100, p[6] || 0); g.drawArrays(g.TRIANGLES, 0, 3); } }
    g.disable(g.BLEND); g.activeTexture(g.TEXTURE0); if (pc) pc.tick(); if (!H.classList.contains('lqN')) mine(true);
  }

  /* 浮在紙上的按鍵在哪裡（左上切換列在外框） */
  const PILL = ['main > nav[aria-label="工具列"]', 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])', '#nqAI', '[class*="_dock_"] form'];
  function find() {
    const out = [], add = (e, fx, fy) => { if (!e) return; const r = e.getBoundingClientRect(), c = e.ownerDocument.defaultView.getComputedStyle(e); if (r.width < 8 || c.visibility === 'hidden') return; let al = 1; for (let q = e; q && q !== e.ownerDocument.body; q = q.parentElement) al *= +q.ownerDocument.defaultView.getComputedStyle(q).opacity; if (al < .05) return; const x = r.left - fx, y = r.top - fy; if (x > W || y > V || x + r.width < 0 || y + r.height < 0) return; out.push([x, y, r.width, r.height, Math.min(r.height / 2, parseFloat(c.borderTopLeftRadius) || 0), al * 100, e.id === 'nqAI' ? 1 : 0, 100 * (e.dataset.lqT ? e.dataset.lqT === 'd' : H.classList.contains('gdK'))].map(Math.round)); };
    for (const s of PILL) add(D.querySelector(s), 0, 0); try { if (parent !== window) { let fx = 0, fy = 0; for (let q = frameElement; q; q = q.offsetParent) { fx += q.offsetLeft; fy += q.offsetTop; }   /* 用排版的位置，不用畫面上的：換頁進場時整頁在輕輕移動，照畫面量會以為切換列一直在動 */ const on = bar(); if (on) add(parent.document.getElementById('nav'), fx, fy); if (parent.document.documentElement.classList.contains('lqN') !== (on && H.classList.contains('lqN'))) mine(H.classList.contains('lqN')); } } catch (e) {}
    return out;
  }
  const safe = () => parseFloat(getComputedStyle(H).getPropertyValue('--lnS')) || 0;
  const reach = () => { const mid = V / 2; hT = TOP + safe(); hB = BOT; for (const [, t, , h] of pills) { if (t + h / 2 < mid) hT = Math.max(hT, t + h + HALO); else hB = Math.max(hB, V - t + HALO); } hT = Math.ceil(Math.min(hT, mid)); hB = Math.ceil(Math.min(hB, mid)); };

  /* 把紙的上下兩段照現在畫面上的樣子抓下來（紙、筆跡、捲動時用的整頁圖），只抓紙面 */
  /* 選單底下那一塊紙（glass.js 用）：q 已經移到畫面座標 */
  function grab(q, y, h) {
    const e = E; if (!e || !e.r.slots) return false; const b = e.r.paper.parentElement, k = e.cam.scale; q.fillStyle = `rgb(${bgc.map(v => Math.round(v * 255))})`; q.fillRect(0, y, W, h); q.save(); q.beginPath(); for (const z of e.r.slots) q.rect(e.cam.x + z.x * k, e.cam.y + z.y * k, z.w * k, z.h * k); q.clip();
    for (const c of b.querySelectorAll('canvas')) { if (!c.width || c === e.r.live) continue; const r = c.getBoundingClientRect(); if (r.width > 1 && r.top < y + h && r.bottom > y) try { q.drawImage(c, r.left, r.top, r.width, r.height); } catch (x) {} } q.restore(); return true;
  }
  function paint() {
    const e = E; if (!e || !W || !G || D.hidden || G.g.isContextLost()) return; stale = true; if (away()) return; stale = false; const b = e.r.paper.parentElement, o = b.getBoundingClientRect(), k = e.cam.scale, list = [], sl = e.r.slots.map(q => [e.cam.x + q.x * k, e.cam.y + q.y * k, q.w * k, q.h * k]).filter(q => q[1] < V && q[1] + q[3] > 0); side = [Math.min(...sl.map(q => q[0])), Math.max(...sl.map(q => q[0] + q[2]))]; if (!sl.length) side = [0, W]; slots = sl;
    for (const c of b.querySelectorAll('canvas')) { if (!c.width || c === e.r.live) continue; const r = c.getBoundingClientRect(); if (r.width < 2 || r.bottom < o.top || r.top > o.bottom || r.right < o.left || r.left > o.right) continue; list.push([c, r]); }
    span().forEach(([y, h], i) => {
      if (src.width !== W || src.height !== h) { src.width = W; src.height = h; } sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, W, h); sx.save(); sx.beginPath(); for (const q of sl) sx.rect(q[0], q[1] - y, q[2], q[3]); sx.clip();
      for (const [c, r] of list) if (r.top < y + h && r.bottom > y) try { sx.drawImage(c, r.left, r.top - y, r.width, r.height); } catch (q) {} sx.restore();
      /* 紙的左右邊往外延伸一段再糊，邊緣才不會往裡面縮成圓角（畫的時候照紙的邊切齊） */
      for (const [l, t, w, q] of sl) { const a = Math.ceil(l) + 1, z = Math.floor(l + w) - 2, u = Math.max(0, t - y), n = Math.min(h, t - y + q) - u; if (n <= 0 || w < 8) continue; if (a > 1 && l - side[0] < 1) sx.drawImage(src, a, u, 1, n, a - 61, u, 61, n); if (z < W - 2 && side[1] - l - w < 1) sx.drawImage(src, z, u, 1, n, z, u, 61, n); }
      feed(i, h);
    }); G.ok = true; draw();
  }

  /* 按鍵收合、展開、換位置：那一圈慢慢變成新的形狀，不要跳 */
  const same = (a, b) => a.length === b.length && a.every((p, i) => p.every((v, j) => Math.abs(v - b[i][j]) < 1));
  function shape(force) {
    const n = find(); if (!force && same(n, aim)) return; aim = n; cancelAnimationFrame(mv);
    if (force || n.length !== pills.length || matchMedia('(prefers-reduced-motion:reduce)').matches) { pills = n; reach(); paint(); return; }
    const a = pills, fade = G && G.ok && a.every((p, i) => p.slice(0, 5).every((v, j) => Math.abs(v - n[i][j]) < 1)), t0 = now(), go = () => { const t = Math.min(1, (now() - t0) / 320), k = 1 - (1 - t) ** 3; pills = a.map((p, i) => p.map((v, j) => v + (n[i][j] - v) * k)); if (t < 1) { draw(); mv = requestAnimationFrame(go); } else if (fade) draw(); else ext(n); };
    /* 紙只在範圍變了才重抓：先抓夠前後兩種位置，中間每一格只重畫玻璃 */ const ext = l => { const o = hT + ',' + hB, q = pills; pills = l; reach(); pills = q; if (o !== hT + ',' + hB || !G || !G.ok) paint(); else draw(); }; if (!fade) ext(a.concat(n)); mv = requestAnimationFrame(go);
  }
  const busy = () => now() - penT < 700, later = ms => { clearTimeout(tm); tm = setTimeout(() => { if (busy() || pen) return later(400); if (stale) paint(); }, ms); };
  function hook() {
    const e = ed(); if (!e || e === E) return; E = e; if (e.__veil) return; e.__veil = 1; let cam = ''; const f = e.frame;
    /* 跟在引擎畫完的同一格後面：鏡頭動了就每一格跟著畫（隔格畫會比紙慢，看起來在跳）；寫字時多了筆跡，等手停下來再畫；復原、貼上這類就馬上畫 */
    e.frame = function (t) { const ink = this.dirty.paper || this.dirty.ink || this.pendingAppend, r = f.call(this, t), c = this.cam, k = c.x + ',' + c.y + ',' + c.scale; if (this !== E) return r; if (k !== cam) { cam = k; for (const q of holes) shut(q); paint(); stale = true; later(260); } else if (ink) { rev++; if (busy() || pen) { stale = true; later(260); } else paint(); } return r; };
    stale = true; later(60);
  }
  /* 筆畫到（或快要到）上下那一帶：附近先讓開，跟著筆變寬，停筆 4 秒合起來。只重畫最後兩步，不重抓紙面 */
  let hr = 0, ht = 0; const move = t => { const d = Math.min(50, t - ht || 16); ht = t; let go = false; for (const q of holes) { const v = q.v; q.v = Math.max(0, Math.min(1, v + (q.on ? d / 130 : -d / 700))); const k = 1 - Math.exp(-d / 40); for (const [c, e] of [['a', 'ta'], ['b', 'tb']]) { const g = q[e] - q[c]; q[c] = Math.abs(g) < .5 ? q[e] : (go = true, q[c] + g * k); } if (q.v !== v) go = true; } draw(); hr = go ? requestAnimationFrame(move) : 0; };
  const run = () => { if (!hr) { ht = 0; hr = requestAnimationFrame(move); } }, shut = q => { clearTimeout(q.t); if (q.on) { q.on = false; run(); } };
  let pen = 0; const near = e => { const y = e.clientY, i = y < hT + 30 ? 0 : y > V - hB - 30 ? 1 : -1; if (i < 0) return; const q = holes[i], l = e.clientX - 34, r = e.clientX + 34; if (!q.on) { q.on = true; if (q.v === 0) { q.a = q.ta = l; q.b = q.tb = r; } } q.ta = Math.min(q.ta, l); q.tb = Math.max(q.tb, r); if (q.a !== q.ta || q.b !== q.tb || q.v < 1) run(); clearTimeout(q.t); q.t = setTimeout(() => { if (pen) return near(e); if (stale) paint(); shut(q); }, 4000); };
  const paper = e => E && e.target && E.host && E.host.contains(e.target), hand = e => e.pointerType === 'touch' && !(E && E.draft);   /* 手指是捲動，除非真的在畫 */
  addEventListener('pointerdown', e => { if (!paper(e)) return; if (e.pointerType === 'touch') { if (!pen) pen = e.pointerId + 1; return; } pen = e.pointerId + 1;   /* 手掌不可以搶走正在寫的筆 */ penT = now(); stale = true; near(e); later(720); }, { capture: true, passive: true });
  addEventListener('pointermove', e => { if (pen === e.pointerId + 1 && !hand(e)) near(e); }, { capture: true, passive: true });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (pen !== e.pointerId + 1) return; pen = 0; if (e.pointerType !== 'touch') { penT = now(); stale = true; later(720); } }, { capture: true, passive: true });
  const size = () => { const w = innerWidth, h = innerHeight; if (w === W && h === V) return false; W = w; V = h; DP = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * DP); cv.height = Math.round(h * DP); return true; }, all = () => { if (size()) shape(true); };
  /* 某一塊紙多亮（0～1；不在紙上＝null）。lens.js 用來決定玻璃上的字要深要淺。鏡頭和內容沒變就用上次的，正在寫字也用上次的 */
  const tiny = D.createElement('canvas'), tx = tiny.getContext('2d', { willReadFrequently: true }), memo = new Map(); tiny.width = 12; tiny.height = 4;
  const lum = b => { const e = E; if (!e || !e.r.slots || !e.r.paper) return null; const c = e.cam, id = [b.left, b.top, b.width, b.height].map(Math.round).join(), key = [c.x, c.y, c.scale, rev, TK()].map(v => typeof v === 'number' ? Math.round(v * 10) : v).join(), m = memo.get(id); if (m && (m.key === key || busy() || pen)) return m.v; const k = c.scale, cx = b.left + b.width / 2, cy = b.top + b.height / 2; let on = 0; for (const z of e.r.slots) { const w = Math.min(b.left + b.width, c.x + (z.x + z.w) * k) - Math.max(b.left, c.x + z.x * k), h = Math.min(b.top + b.height, c.y + (z.y + z.h) * k) - Math.max(b.top, c.y + z.y * k); if (w > 0 && h > 0) on += w * h; } on /= b.width * b.height; let v = null;
    if (on > .02) { tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, 12, 4); tx.setTransform(12 / b.width, 0, 0, 4 / b.height, -b.left * 12 / b.width, -b.top * 4 / b.height); tx.save(); tx.beginPath(); for (const z of e.r.slots) tx.rect(c.x + z.x * k, c.y + z.y * k, z.w * k, z.h * k); tx.clip(); for (const q of e.r.paper.parentElement.querySelectorAll('canvas')) { if (!q.width || q === e.r.live) continue; const r = q.getBoundingClientRect(); if (r.width > 1 && r.top < b.top + b.height && r.bottom > b.top) try { tx.drawImage(q, r.left, r.top, r.width, r.height); } catch (x) {} } tx.restore(); try { const d = tx.getImageData(0, 0, 12, 4).data; const u = rgb(), ub = u[0] * .2126 + u[1] * .7152 + u[2] * .0722; let t = 0, al = 0; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; al += a; t += (d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722) / 255 * a + ub * (1 - a); } v = t / 48; if (al / 48 < on * .6) return m ? m.v : null;   /* 紙還沒畫出來（剛切回來）：不要把桌面的黑當成紙的顏色記住 */ } catch (x) {} }
    if (memo.size > 40) memo.clear(); memo.set(id, { key, v }); return v; };
  /* 上下緣化開成什麼顏色：平常是桌面的黑或白；紙和外觀相反時（黑金外觀寫白紙）化進紙的顏色，不然白紙上會浮一片灰（Apple：內容要化進背景） */
  const ends = () => { if (busy() || pen || D.hidden || !W || away()) return; const base = rgb(), bl = base[0] * .2126 + base[1] * .7152 + base[2] * .0722, x0 = Math.max(0, side[0]), x1 = Math.min(W, side[1]); let ch = base.some((q, i) => Math.abs(q - bgc[i]) > .01); if (ch) bgc = base;
    for (const i of [0, 1]) { const v = x1 - x0 > 60 ? lum({ left: x0, top: i ? V - hB * .7 : hT * .2, width: x1 - x0, height: (i ? hB : hT) * .5 }) : null, n = v != null && (bl < .5 ? v > .56 : v < .42) ? (v > .5 ? [.985, .98, .965] : [.09, .09, .095]) : null; if (String(n) !== String(bgE[i])) { bgE[i] = n; ch = true; } }
    if (ch) { stale = true; later(60); } };
  let sf = -1, bg = '', wd = fit(); const tick = () => { if (D.hidden || !innerWidth) return; hook(); if (away()) { mine(H.classList.contains('lqN')); return; } if (stale && !busy() && !pen) later(0); edg.__wide && edg.__wide(); if (edg.classList.contains('lnW') !== wd) { wd = fit(); if (W) shape(true); } all(); if (busy()) return; const s = safe(), b = getComputedStyle(H).getPropertyValue('--v5bg'); if (s !== sf) { sf = s; shape(true); } else shape(); if (b !== bg) { bg = b; rev++; ends(); later(120); } };
  G = boot(); if (!G) return; edg.appendChild(cv); { const w = () => { const f = D.getElementById('ntFiles'); if (!f) return void setTimeout(w, 800); let o = files(); new MutationObserver(() => { const v = files(); if (o !== v) { o = v; tick(); if (!v && stale) paint(); } }).observe(f, { attributes: true }); }; w(); }   /* 檔案頁一收起來就照現在的紙畫 */
  /* 平板省電時會把顯示卡的東西收走：先藏起來，還回來再重建 */
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cv.style.visibility = 'hidden'; edg.classList.remove('gl'); lk = null; mine(false); }); cv.addEventListener('webglcontextrestored', () => { G = boot(); if (G) { paint(); cv.style.visibility = ''; } });
  addEventListener('resize', () => setTimeout(tick, 60)); setInterval(tick, 400); setInterval(ends, 450); tick();
  window.__ntVeil = { lum, half: b => cross([b.left, b.top, b.width, b.height]) > .4, touch: () => { rev++; }, tick, paint, grab, cv, px: (x, y) => { paint(); const d = new Uint8Array(4); G.g.readPixels(Math.round(x * DP), cv.height - 1 - Math.round(y * DP), 1, 1, G.g.RGBA, G.g.UNSIGNED_BYTE, d); return [...d]; }, holes, get pills() { return pills; } };
})();
