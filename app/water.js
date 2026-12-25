/* 水流導覽（12/25 Richard：五秒掌握整個 App，用水流、波動帶著走，不要箭頭那種傳統指示，也不要解釋性文字）。說明在 app/water.md。
   一股水從麥克風流出來，流過真的按鍵：流到哪裡，那幾顆鍵就跟著浮起來、旁邊的水面浮出兩三個字；流到「筆記」「檔案」時頁面真的被水推開。
   平板、桌面放在外框（app.html），手機放在 app-phone.html，兩邊同一份。
   - 隨時可以碰：碰到真的鍵，那顆鍵照常作用、水退掉；碰空白處水直接流回麥克風。
   - 只有第一次會自己流；之後在右上「更多」→「看水流一遍」（window.__ntWater.run()）。
   - 水是一張 WebGL2 畫布，只畫水附近那一塊，流完整張移除，平常不佔任何效能。沒有 WebGL2 或系統開了「減少動態」：不流動，只在鍵旁邊浮出字。 */
(() => {
  'use strict';
  const D = document, $ = i => D.getElementById(i), fT = $('fT'), fN = $('fN'), SHELL = !!(fT && fN), KEY = 'nt_flow';
  const W = k => { try { return k === 'T' ? (SHELL ? fT.contentWindow : window) : fN && fN.contentWindow; } catch (e) { return null; } };
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const RM = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, hexv = h => { h = String(h).replace('#', ''); const n = parseInt(h.length === 3 ? h.replace(/./g, c => c + c) : h.slice(0, 6), 16) || 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

  /* ---------- 找到真的鍵：回傳在這一頁座標裡的位置 ---------- */
  const seen = e => { if (!e || !e.isConnected) return null; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return null; const w = e.ownerDocument.defaultView; let x = 0, y = 0; if (w !== window) { const f = w === W('T') ? fT : fN; const q = f.getBoundingClientRect(); x = q.left; y = q.top; } return { e, x: r.left + x + r.width / 2, y: r.top + y + r.height / 2, w: r.width, h: r.height }; };
  const q = (k, s) => { const w = k === 'S' ? window : W(k); if (!w) return null; try { for (const e of w.document.querySelectorAll(s)) { const r = seen(e), c = r && w.getComputedStyle(e); if (r && c.visibility !== 'hidden' && +c.opacity > .05) return r; } } catch (e) {} return null; };
  const byText = (k, s, t) => { const w = W(k); if (!w) return null; for (const e of w.document.querySelectorAll(s)) if (e.textContent.trim().startsWith(t)) { const r = seen(e); if (r) return r; } return null; };

  /* ---------- 水：流動的軌跡＋水窪（字浮在上面）＋水波 ---------- */
  const N = 26, NP = 4, ND = 9;
  const VS = '#version 300 es\nin vec2 a;uniform vec4 b;uniform vec2 s;out vec2 p;void main(){p=mix(b.xy,b.zw,a);vec2 c=p/s*2.-1.;gl_Position=vec4(c.x,-c.y,0,1);}';
  const FS = `#version 300 es
precision highp float;in vec2 p;out vec4 o;uniform vec3 P[${N}];uniform vec4 Q[${NP}];uniform vec3 G[${ND}];uniform vec3 A,B;uniform float t,dk;
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float pq;
float body(vec2 x){
  float d=1e4;pq=1e4;
  for(int i=0;i<${N - 1};i++){vec2 a=P[i].xy,e=P[i+1].xy-a;float h=clamp(dot(x-a,e)/max(dot(e,e),1e-3),0.,1.);d=min(d,length(x-a-e*h)-mix(P[i].z,P[i+1].z,h));}
  for(int i=0;i<${ND};i++)if(G[i].z>.3)d=sm(d,length(x-G[i].xy)-G[i].z,16.);
  for(int i=0;i<${NP};i++){if(Q[i].w<1.)continue;vec2 h=Q[i].zw;float r=h.y;vec2 u=abs(x-Q[i].xy)-vec2(max(h.x-r,0.),0.);u.x=max(u.x,0.);
    float w=(sin((x.x-Q[i].x)*.050+t*6.+float(i))*1.7+sin((x.x-Q[i].x)*.085-t*4.5)*.9)*smoothstep(2.,r,abs(x.y-Q[i].y));float z=length(u)-r+w;pq=min(pq,z);d=sm(d,z,26.);}
  return d;}
void main(){
  float d=body(p),wl=smoothstep(8.,-8.,pq);float sh=body(p-vec2(0.,9.));
  float shadow=.26*exp(-max(sh,0.)/9.);
  if(d>1.2){o=vec4(vec3(.22,.15,.04)*(1.-dk)*shadow,shadow*(dk>.5?1.5:.8));return;}
  vec2 g=vec2(body(p+vec2(1.,0.))-body(p-vec2(1.,0.)),body(p+vec2(0.,1.))-body(p-vec2(0.,1.)))*.5;
  float k=clamp(-d/mix(9.,12.,wl),0.,1.);float sl=(1.-k)*(1.-k)*2.2;
  vec2 rip=vec2(sin(p.x*.045+p.y*.03-t*7.),cos(p.y*.05-p.x*.028+t*6.))*mix(.24,.07,wl);
  vec3 n=normalize(vec3(g*sl+rip,1.));
  vec3 L=normalize(vec3(-.45,-.8,.75));float spec=pow(max(dot(n,normalize(L+vec3(0,0,1.))),0.),46.);
  float glow=smoothstep(.15,.95,dot(n.xy,vec2(.35,.75)));float rim=1.-n.z;
  vec3 c=mix(A,B,clamp(rim*1.25+.10+.16*sin(p.y*.05+p.x*.013-t*2.),0.,1.));
  c+=A*glow*.42;c=mix(c,vec3(1.),clamp(spec*.95,0.,1.));
  float a=clamp(mix(.60,.95,wl)+rim*.55+spec*.5+glow*.15,0.,1.)*smoothstep(1.2,-.6,d);
  o=vec4(c*a,a);}`;
  /* 水波：只有一圈亮邊和暗邊，像光在水面上折了一下 */
  const FR = `#version 300 es
precision highp float;in vec2 p;out vec4 o;uniform vec4 R;uniform vec3 A;uniform float dk;
void main(){float d=length(p-R.xy)-R.z,w=1.+R.z*.02;float e=0.,m=0.;
  for(int i=0;i<3;i++){float x=d+float(i)*26.;float f=(1.-float(i)*.3);e+=f*exp(-x*x/(18.+w*3.));m+=f*exp(-(x-7.)*(x-7.)/(40.+w*4.));}
  vec2 u=(p-R.xy)/max(length(p-R.xy),1.);float l=.55+.45*dot(u,normalize(vec2(-.5,-.85)));
  vec3 c=mix(A,vec3(1.),l*.75);float a=clamp(e*(.35+.55*l),0.,1.)*R.w;float s=m*.16*R.w*(1.-dk*.4);o=vec4(c*a+vec3(.28,.2,.06)*s*(1.-a),a+s*(1.-a));}`;

  let gl, cv, prog, prr, U, UR, SC = 1;
  const mk = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); return p; };
  const loc = (p, L) => Object.fromEntries(L.map(n => [n, gl.getUniformLocation(p, n)]));
  function setup() {
    cv = D.createElement('canvas'); cv.id = 'ntWater'; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:70;pointer-events:none';
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) return false;
    try { prog = mk(VS, FS); prr = mk(VS, FR); } catch (e) { console.warn('[水流]', e); return false; }
    U = loc(prog, ['b', 's', 'P', 'Q', 'G', 'A', 'B', 't', 'dk']); UR = loc(prr, ['b', 's', 'R', 'A', 'dk']);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); D.body.append(cv); size(); return true;
  }
  const size = v => { if (!cv) return; SC = v || Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(innerWidth * SC); cv.height = Math.round(innerHeight * SC); };
  /* 顏色跟著現在的外觀：白金、黑金用金色，其他外觀用它自己的重點色 */
  const tint = () => { const r = SHELL ? D.documentElement : D.documentElement, gold = r.classList.contains('gd'), P = window.__v5PalNow && window.__v5PalNow(), cs = getComputedStyle(D.body), pl = window.__ntPLook, a = pl && pl.now && pl.now() === 'custom' ? pl.custom().a : cs.getPropertyValue('--acc').trim() || '#b48f55';
    const dark = P ? P.dark : r.classList.contains('gdK') || r.classList.contains('lnDk'); if (gold || (!P && !/^#/.test(a))) return { A: hexv('#f1dba8'), B: hexv('#b98a35'), on: '#2a1f0a', dk: dark ? 1 : 0 };
    const g2 = P ? P.g2 : a, m = hexv(g2), L = .3 * m[0] + .59 * m[1] + .11 * m[2]; return { A: m.map(v => lerp(v, 1, L < .2 ? .22 : .45)), B: m, on: L > .42 ? '#231a0a' : '#fff', dk: dark ? 1 : 0 }; };

  /* ---------- 時鐘：慢的那一格不跳過，水照順序流完 ---------- */
  let S = null;
  function frame(now) {
    const s = S; if (!s) return; const gap = s.prev ? now - s.prev : 16, dt = clamp(gap / 1000, 0, .05); s.slow = gap > 45 ? s.slow + 1 : 0; if (s.slow > 11 && SC > .7) { size(.6); s.slow = 0; }   /* 顯示晶片跟不上就把水畫粗一點，不拖慢整個畫面 */ s.prev = now; s.t += dt * s.rate;
    for (const j of [...s.jobs]) { const k = clamp((s.t - j.t0) / j.d, 0, 1); j.f(k); if (k >= 1) { s.jobs.delete(j); j.ok(); } }
    /* 流得快的時候甩出小水珠，落下來再縮掉 */
    const vx = (s.x - s.px) / Math.max(dt * s.rate, .004), vy = (s.y - s.py) / Math.max(dt * s.rate, .004), sp = Math.hypot(vx, vy); s.px = s.x; s.py = s.y; if (sp > 500 && s.r > 4 && s.t > s.nd && s.drops.length < ND) { s.nd = s.t + .05; const j = Math.random() - .5, q = Math.random(); s.drops.push({ x: s.x + j * 10, y: s.y + j * 10, vx: vx * (.25 + q * .4) - vy / sp * j * 320, vy: vy * (.25 + q * .4) + vx / sp * j * 320, r: 3 + q * 5, l: 1 }); }
    for (const g of s.drops) { const h = dt * s.rate; g.x += g.vx * h; g.y += g.vy * h; g.vx *= 1 - 2.6 * h; g.vy = g.vy * (1 - 2.6 * h) + 620 * h; g.l -= h * 2.1; } s.drops = s.drops.filter(g => g.l > 0);
    s.hist.unshift({ t: s.t, x: s.x, y: s.y }); while (s.hist.length > 2 && s.hist[s.hist.length - 1].t < s.t - .7) s.hist.pop();
    if (gl) draw(s); if (S === s) s.raf = requestAnimationFrame(frame);
  }
  const over = (d, f) => new Promise(ok => { if (!S) return ok(); S.jobs.add({ t0: S.t, d, f, ok }); });
  const wait = d => over(d, () => {});
  const drops = new Float32Array(ND * 3), tail = new Float32Array(N * 3), pools = new Float32Array(NP * 4);
  function draw(s) {
    const w = innerWidth, h = innerHeight; gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (s.rings.length) { gl.useProgram(prr); gl.uniform2f(UR.s, w, h); gl.uniform3fv(UR.A, s.c.A); gl.uniform1f(UR.dk, s.c.dk);
      for (const r of s.rings) if (r.a > .01 && r.r > 0) { const z = r.r + 30; gl.uniform4f(UR.b, Math.max(0, r.x - z), Math.max(0, r.y - z), Math.min(w, r.x + z), Math.min(h, r.y + z)); gl.uniform4f(UR.R, r.x, r.y, r.r, r.a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    /* 水流的身體：過去半秒走過的地方，頭粗尾細；停下來時尾巴自己流進來 */
    let x0 = 1e4, y0 = 1e4, x1 = -1e4, y1 = -1e4, i = 0; const H = s.hist, len = s.len;
    for (let k = 0; k < N; k++) { const T = s.t - k / (N - 1) * len; while (i < H.length - 1 && H[i + 1].t > T) i++; const a = H[i], b = H[Math.min(i + 1, H.length - 1)], f = a.t > b.t ? clamp((a.t - T) / (a.t - b.t), 0, 1) : 0, u = k / (N - 1), dx = a.x - b.x, dy = a.y - b.y, l = Math.hypot(dx, dy), m = l > .5 ? (Math.sin(T * 15 - s.t * 4) * 15 + Math.sin(T * 34) * 5) * Math.sin(Math.min(1, u * 1.6) * 1.57) / l : 0, x = lerp(a.x, b.x, f) - dy * m, y = lerp(a.y, b.y, f) + dx * m, r = s.r * (Math.pow(1 - u, .85) * (1 + .30 * Math.sin(T * 31 + 1)) + .05);
      tail[k * 3] = x; tail[k * 3 + 1] = y; tail[k * 3 + 2] = Math.max(r, s.r > 0 ? .4 : -50); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    drops.fill(0); s.drops.forEach((g, k) => { if (k >= ND) return; const v = g.r * Math.min(1, g.l * 2.2); drops.set([g.x, g.y, v], k * 3); x0 = Math.min(x0, g.x); x1 = Math.max(x1, g.x); y0 = Math.min(y0, g.y); y1 = Math.max(y1, g.y); });
    pools.fill(0); s.pools.slice(0, NP).forEach((p, k) => { const v = p.k; if (v < .02) return; pools.set([p.x, p.y, p.w / 2 * v, p.h / 2 * Math.min(1, v * 1.15)], k * 4); x0 = Math.min(x0, p.x - p.w / 2); x1 = Math.max(x1, p.x + p.w / 2); y0 = Math.min(y0, p.y - p.h / 2); y1 = Math.max(y1, p.y + p.h / 2); });
    if (s.r <= 0 && !s.drops.length && !s.pools.some(p => p.k >= .02)) return;
    gl.useProgram(prog); gl.uniform2f(U.s, w, h); gl.uniform3fv(U.A, s.c.A); gl.uniform3fv(U.B, s.c.B); gl.uniform1f(U.t, s.t); gl.uniform1f(U.dk, s.c.dk); gl.uniform3fv(U.P, tail); gl.uniform4fv(U.Q, pools); gl.uniform3fv(U.G, drops);
    gl.uniform4f(U.b, Math.max(0, x0 - 46), Math.max(0, y0 - 46), Math.min(w, x1 + 46), Math.min(h, y1 + 56)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ---------- 水面一波過去，真的鍵跟著浮起來 ---------- */
  const KEYS = 'button,[role=button],.lnG,#nttBtn';
  function wave(x, y, d = .95, a = 1, amp = 9, R0) {
    const s = S; if (!s) return; const R = R0 || Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40, r = { x, y, r: 0, a }; s.rings.push(r);
    over(d, k => { const e = 1 - Math.pow(1 - k, 1.7); r.r = R * e; r.a = a * (1 - k) * Math.min(1, k * 8); }).then(() => { const i = s.rings.indexOf(r); if (i >= 0) s.rings.splice(i, 1); });
    if (RM.matches) return; const L = []; for (const w of new Set([window, W('T'), W('N')])) { if (!w) continue; const f = w === window ? null : w === W('T') ? fT : fN; if (f && getComputedStyle(f).visibility === 'hidden') continue; try { for (const e of w.document.querySelectorAll(KEYS)) { if (L.length > 90) break; const b = seen(e); if (b && b.x > 0 && b.y > 0 && b.x < innerWidth && b.y < innerHeight) L.push([b, w]); } } catch (e) {} }
    for (const [b, w] of L) try { const c = w.getComputedStyle(b.e); if (c.translate !== 'none' || c.visibility === 'hidden') continue; const u = Math.hypot(b.x - x, b.y - y) / R; if (u > 1) continue; const at = d * (1 - Math.pow(1 - u, 1 / 1.7)), h = amp * (1 - u * .7);
      new w.Animation(new w.KeyframeEffect(b.e, [{ translate: '0 0', easing: 'cubic-bezier(.3,0,.4,1)' }, { translate: '0 ' + -h + 'px', offset: .3, easing: 'cubic-bezier(.4,0,.5,1)' }, { translate: '0 ' + h * .45 + 'px', offset: .62, easing: 'ease-in-out' }, { translate: '0 0' }], { duration: 760, delay: at * 1000 }), w.document.timeline).play(); } catch (e) {}
  }
  const bump = r => { if (!r) return; try { const w = r.e.ownerDocument.defaultView; if (w.__ntBump) return w.__ntBump(r.e); } catch (e) {} };

  /* ---------- 一段一段流：flow 流過去、well 浮出字 ---------- */
  function flow(x, y, d, bend = 0) { const s = S; if (!s) return Promise.resolve(); const ax = s.x, ay = s.y, dx = x - ax, dy = y - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, b = bend * L, b1 = clamp(ax + dx * .3 + nx * b, 10, innerWidth - 10), c1 = clamp(ay + dy * .3 + ny * b, 10, innerHeight - 10), b2 = clamp(ax + dx * .7 + nx * b * .7, 10, innerWidth - 10), c2 = clamp(ay + dy * .7 + ny * b * .7, 10, innerHeight - 10);
    return over(d, k => { const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, i = 1 - e; s.x = i * i * i * ax + 3 * i * i * e * b1 + 3 * i * e * e * b2 + e * e * e * x; s.y = i * i * i * ay + 3 * i * i * e * c1 + 3 * i * e * e * c2 + e * e * e * y; }); }
  const M = (() => { let c; return (t, f) => { c = c || D.createElement('canvas').getContext('2d'); c.font = f; return c.measureText(t).width; }; })(), FONT = '650 19px "Noto Sans TC","PingFang TC",system-ui,sans-serif';
  /* 字放在鍵的哪一邊：靠近邊緣就自己移進來 */
  function well(r, text, side) {
    const s = S; if (!s || !r) return null; const w = Math.ceil(M(text, FONT)) + 44, h = 50, g = 12; let x = r.x, y = r.y; if (side === 'up') y = r.y - r.h / 2 - g - h / 2; else if (side === 'down') y = r.y + r.h / 2 + g + h / 2; else if (side === 'left') x = r.x - r.w / 2 - g - w / 2; else if (side === 'right') x = r.x + r.w / 2 + g + w / 2;
    x = clamp(x, w / 2 + 10, innerWidth - w / 2 - 10); y = clamp(y, h / 2 + 10, innerHeight - h / 2 - 10);
    const p = { x, y, w, h, k: 0 }, e = D.createElement('div'); e.className = 'ntWt'; e.style.cssText = `left:${x}px;top:${y}px;color:${s.c.on}`; e.innerHTML = [...text].map((c, i) => `<i style="--i:${i}">${c}</i>`).join(''); if (!gl) { e.classList.add('st'); }
    s.box.append(e); s.pools.push(p); s.say.push(text); requestAnimationFrame(() => e.classList.add('on'));
    over(.42, k => { p.k = k >= 1 ? 1 : 1 - Math.pow(2, -9 * k) * Math.cos(k * 9.5); });
    p.off = d => { if (p.gone) return; p.gone = 1; e.classList.add('bye'); const k0 = p.k; over(d || .26, k => { p.k = k0 * (1 - k * k); }).then(() => { const i = s.pools.indexOf(p); if (i >= 0) s.pools.splice(i, 1); e.remove(); }); }; bump(r); return p;
  }
  const drain = (L, d) => L.forEach(p => p && p.off(d));

  /* ---------- 水把頁面推開：新的一頁從那顆鍵擴散出來（平板、桌面） ---------- */
  function wash(from, to, x, y, go) {
    const s = S, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20;
    from.style.cssText += ';transition:none;opacity:1;visibility:visible;transform:none'; to.style.cssText += ';transition:none;opacity:1;visibility:visible;transform:none;z-index:1;clip-path:circle(0px at ' + x + 'px ' + y + 'px)'; go();
    const r = { x, y, r: 0, a: 1 }; s.rings.push(r); s.wash = () => { for (const f of [from, to]) for (const p of ['opacity', 'visibility', 'transform', 'z-index', 'clip-path']) f.style.removeProperty(p); void to.offsetWidth; for (const f of [from, to]) f.style.removeProperty('transition'); s.wash = null; };   /* 先定位再把過渡還回去，不然舊的那頁會又淡一次 */
    return over(.5, k => { if (!s.wash) return; const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; r.r = R * e; r.a = k > .8 ? (1 - k) * 5 : 1; to.style.clipPath = 'circle(' + r.r + 'px at ' + x + 'px ' + y + 'px)'; }).then(() => { const i = s.rings.indexOf(r); if (i >= 0) s.rings.splice(i, 1); s.wash && s.wash(); });
  }
  const seg = m => D.querySelector('#seg button[data-m=' + m + ']'), press = e => { try { e && e.click(); } catch (x) {} };
  const alive = s => S === s && !s.end;

  /* ---------- 路線 ---------- */
  const mic = () => q('T', '#vbtn'), kbd = () => q('T', '#mxKb') || q('T', '#v15kb'), plus = () => q('T', '#inkBar button[data-t=add]') || q('T', '#v15plus') || byText('T', 'button[aria-label^="加"]', '');
  async function home(s, first) {   /* 麥克風、打字、拍題目：三顆鍵一起被一個浪頭托起來 */
    const m = mic(); if (!m) return; let k = kbd(), p = plus(); const one = k && k.e.id === 'v15kb'; if (one) { p = k; k = null; }   /* 手機：打字和拍照都在「＋」裡 */ const row = k && Math.abs(k.y - m.y) < 30, L = [];
    s.x = m.x; s.y = m.y; s.hist.length = 0; over(.25, e => { s.r = (innerWidth < 600 ? 10 : 14) * e; }); wave(m.x, m.y, .9, 1, 10); L.push(well(m, '用說的問', 'up')); if (row) L.push(well(k, '打字', 'up')); if (p) L.push(well(p, one ? '打字、拍題目' : '拍題目', 'up')); spread(L); flow(m.x, L[0].y, .2); await wait(.92); return L;
  }
  /* 同一排的字靠太近就往兩邊推開一點 */
  function spread(L) { L = L.filter(Boolean); const row = L.filter(p => Math.abs(p.y - L[0].y) < 24).sort((a, b) => a.x - b.x), c = row.indexOf(L[0]), mv = (p, x) => { const n = S && [...S.box.children].find(e => Math.abs(parseFloat(e.style.left) - p.x) < .5 && Math.abs(parseFloat(e.style.top) - p.y) < .5); p.x = x; if (n) n.style.left = x + 'px'; };
    for (let i = c + 1; i < row.length; i++) { const x = row[i - 1].x + (row[i - 1].w + row[i].w) / 2 + 3; if (row[i].x < x) mv(row[i], x); } for (let i = c - 1; i >= 0; i--) { const x = row[i + 1].x - (row[i + 1].w + row[i].w) / 2 - 3; if (row[i].x > x) mv(row[i], x); } }

  async function tablet(s) {
    let L = await home(s); if (!alive(s)) return; const n = seen(seg('N')), sp = seen($('bSplit'));
    drain(L); await flow(sp ? sp.x : n.x, sp ? sp.y + 30 : n.y, .4, .2); if (!alive(s)) return; if (sp) { L = [well(sp, '邊聽邊寫', 'down')]; await wait(.34); if (!alive(s)) return; } else L = [];
    await flow(n.x, n.y + 2, .14, -.3); if (!alive(s)) return; bump(n); wash(fT, fN, n.x, n.y, () => press(seg('N'))); await wait(.22); if (!alive(s)) return; drain(L);
    /* 筆記：流到筆，再橫過整張紙，流進 AI 圓鍵 */
    const pen = q('N', 'nav button[aria-label="筆"]'), ai = q('N', '#nqAI'); L = [];
    if (pen) { await flow(pen.x, pen.y, .28, .12); if (!alive(s)) return; wave(pen.x, pen.y, .8, .7, 7); const vert = pen.x < 70 || pen.x > innerWidth - 70; L.push(well(pen, '寫', vert ? (pen.x < 70 ? 'right' : 'left') : pen.y > innerHeight / 2 ? 'up' : 'down')); await wait(.2); if (!alive(s)) return; }
    if (ai) { await flow(ai.x, ai.y, .4, -.14); if (!alive(s)) return; wave(ai.x, ai.y, .8, .7, 7); L.push(well(ai, '問這一頁', ai.x > innerWidth / 2 ? 'left' : 'right')); await wait(.44); if (!alive(s)) return; } drain(L);
    /* 檔案：備份、做講義、放講義 */
    const f = seen($('bFolder')); await flow(f.x, f.y, .36, -.16); if (!alive(s)) return; bump(f); wave(f.x, f.y, .8, 1, 8); press($('bFolder')); await wait(.14); if (!alive(s)) return; L = [];
    const bk = byText('N', '#nfFolders button', '備份'), ho = q('N', '#nfHo'), add = q('N', '#v5Add'); if (bk) L.push(well(bk, '自動備份', 'down')); const H = [];
    if (ho) { await flow(ho.x, ho.y + 50, .32, .12); if (!alive(s)) return; H.push(well(ho, '出一份講義', 'down')); } if (add) { await flow(add.x, add.y + 50, .16, .1); if (!alive(s)) return; H.push(well(add, '放講義', 'down')); } spread(H); await wait(.62); if (!alive(s)) return; drain(L.concat(H));
    /* 流回麥克風 */
    const l = seen(seg('L')); await flow(l.x, l.y, .34, -.1); if (!alive(s)) return; bump(l); wash(fN, fT, l.x, l.y, () => press(seg('L'))); await wait(.16); if (!alive(s)) return; const m = mic(); if (m) { await flow(m.x, m.y, .38, -.2); if (!alive(s)) return; into(s, m); await wait(.55); }
  }
  async function phone(s) {
    let L = await home(s); if (!alive(s)) return; const go = async (r, t, side, b) => { if (!r) return; await flow(r.x, r.y, .5, b); if (!alive(s)) return; wave(r.x, r.y, .7, .8, 7); L = [well(r, t, side)]; await wait(.7); }; drain(L);
    await go(q('T', '#nttBtn'), '排到考試那天', 'down', .2); if (!alive(s)) return; drain(L); await go(q('T', '#lnMo'), '重點、外觀、設定', 'down', -.2); if (!alive(s)) return; drain(L); const m = mic(); if (m) { await flow(m.x, m.y, .5, -.2); if (!alive(s)) return; into(s, m); await wait(.5); }
  }
  const into = (s, m) => { const r = s.r; over(.22, k => { s.r = r * (1 - k); }); bump(m); wave(m.x, m.y, .9, .9, 6); };

  /* 減少動態、沒有 WebGL2：不流動，鍵旁邊浮出字就好 */
  async function still(s) { s.r = 0; const L = await home(s); if (!alive(s)) return; await wait(1.4); if (L) drain(L); await wait(.4); }

  /* ---------- 開始、結束、被碰到 ---------- */
  const CSS = `.ntWt{position:fixed;z-index:71;translate:-50% -50%;pointer-events:none;white-space:nowrap;font:${FONT};line-height:1;letter-spacing:.02em}.ntWt i{display:inline-block;font-style:normal;opacity:0;transform:translateY(16px);transition:opacity .16s calc(var(--i)*28ms + 60ms),transform .42s cubic-bezier(.2,1.5,.4,1) calc(var(--i)*28ms + 60ms)}.ntWt.on i{opacity:1;transform:none}.ntWt.bye i{opacity:0;transform:translateY(8px);transition-duration:.12s,.16s;transition-delay:0s}
  .ntWt.st{padding:15px 22px;border-radius:25px;background:#ecd39a}@media(prefers-reduced-motion:reduce){.ntWt i{transform:none!important;transition:opacity .2s}}`;
  const wins = () => [...new Set([window, W('T'), W('N')])].filter(Boolean), hush = v => { for (const w of wins()) try { w.document.documentElement.classList.toggle('ntFlowing', v); } catch (e) {} };
  function touch(e) {
    const s = S; if (!s || !e.isTrusted) return; const t = e.target, hit = t && t.closest && t.closest('button,a,input,textarea,select,[role=button],.lnG'); if (e.type === 'click') { if (s.eat && Date.now() - s.eat < 700) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    if (hit && !s.end) return stop(false); e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'pointerdown') { s.eat = Date.now(); stop(true); }
  }
  /* 碰空白處：水流回首頁的麥克風；碰到鍵：留在那裡，水就地退掉 */
  async function stop(back) {
    const s = S; if (!s || s.end) return; s.end = 1; s.jobs.forEach(j => { s.jobs.delete(j); j.f === undefined || j.ok(); }); s.rings.length = 0; if (s.wash) s.wash(); drain(s.pools.slice(), .18);
    if (SHELL && back && !D.body.classList.contains('L')) press(seg('L')); if (back) { const m = mic(); if (m && s.r > 0) { await flow(m.x, m.y, .34, .1); if (S === s) into(s, m); } } else { const r = s.r; over(.2, k => { s.r = r * (1 - k); }); } await wait(.5); fin(s);
  }
  function fin(s) { if (S !== s) return; cancelAnimationFrame(s.raf); if (s.wash) s.wash(); S = null; s.box.remove(); if (gl) { const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } if (cv) cv.remove(); cv = gl = null; hush(false);
    for (const [w, f] of s.on2) try { ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(t => w.removeEventListener(t, f, true)); } catch (e) {} removeEventListener('resize', s.rs); ls(KEY, '1'); s.done({ t: s.t, say: s.say, cut: !!s.end }); }
  function run() {
    if (S) return Promise.resolve(null); ls('nq:onboard1', '1');   /* 筆記頁原本那張「1 / 2 下一個」的說明卡不用再跳 */
    if (!$('ntWaterCss')) { const c = D.createElement('style'); c.id = 'ntWaterCss'; c.textContent = CSS; D.head.append(c); } for (const w of wins()) try { if (!w.document.getElementById('ntWaterHush')) { const c = w.document.createElement('style'); c.id = 'ntWaterHush'; c.textContent = 'html.ntFlowing :is(#lnTip,#lnTell,#nqOnb){opacity:0!important;pointer-events:none!important}'; w.document.head.append(c); } } catch (e) {}
    return new Promise(done => {
      const s = S = { t: 0, rate: 1, prev: 0, jobs: new Set(), slow: 0, hist: [], rings: [], pools: [], say: [], x: innerWidth / 2, y: innerHeight - 90, r: 0, drops: [], nd: 0, px: 0, py: 0, len: .40, c: tint(), box: D.createElement('div'), on2: [], done }; s.box.setAttribute('aria-hidden', 'true'); D.body.append(s.box);
      if (RM.matches || !setup()) { gl = null; if (cv) cv.remove(); cv = null; } s.rs = () => { size(); stop(true); }; addEventListener('resize', s.rs); for (const w of wins()) { const f = touch; ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(t => { try { w.addEventListener(t, f, { capture: true, passive: false }); } catch (e) {} }); s.on2.push([w, f]); }
      hush(true); s.raf = requestAnimationFrame(frame);
      (async () => { if (SHELL && !D.body.classList.contains('L')) { press(seg('L')); await wait(.5); } await (gl ? SHELL ? tablet(s) : phone(s) : still(s)); if (!s.end) fin(s); })().catch(e => { console.warn('[水流]', e); fin(s); });
    });
  }
  window.__ntWater = { run, stop: () => stop(true), on: () => !!S };

  /* ---------- 第一次打開：登入完、首頁排好、沒在上課才流 ---------- */
  const fresh = () => { if (ls(KEY) || ls('nt_told')) return false; try { return !W('T').__ntLine.items(4).some(t => t.note !== '試試看'); } catch (e) { return true; } };
  let calm = 0, tries = 0; const look = () => {
    if (ls(KEY) || S || ++tries > 1200) return; let ok = false; try { const w = W('T'), d = w.document, g = d.getElementById('ntGate'), b = d.body.classList, v = d.getElementById('vbtn'); ok = D.visibilityState === 'visible' && w.__ntLine && b.contains('u2home') && !b.contains('live') && !b.contains('quiet') && !(g && w.getComputedStyle(g).display !== 'none') && v && v.offsetWidth > 0 && !d.documentElement.classList.contains('ntBoot') && (!SHELL || (D.body.classList.contains('L') && !D.body.classList.contains('S') && $('cover').classList.contains('off') && W('N').__v5BarSize && q('N', 'nav button[aria-label="筆"]'))); } catch (e) {}
    calm = ok ? calm + 1 : 0; if (calm >= 4) { if (fresh()) run(); return; } setTimeout(look, 250); };
  setTimeout(look, 900);
})();
