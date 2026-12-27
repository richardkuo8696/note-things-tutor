/* 開場引導（12/25 Richard 第三版：不是指著按鍵說「這裡有什麼」，而是每一個都當場用到、馬上看到結果）。說明在 app/water.md。
   平板、桌面放在外框（app.html），手機放在 app-phone.html，兩邊同一份。
   - 平板四件事：說一句老師就畫、拍題目就解、在紙上寫、圈起來就有答案。手機只有前兩件。
   - 示範用的都是寫好的內容：圖是上課那個引擎（mixa/engine.html）真的在畫，但不連 AI、不開麥克風和相機、不花錢；紙是引導自己鋪的一張，寫的字不進他的筆記。
   - 外圍像夢境：四層模糊從焦點往外一層比一層重，沒有邊界。全部打開看結果的時候整層拿掉。
   - 「跳過」或 Esc 隨時離開。只有第一次會自己出現；之後在右上「更多」→「看一遍怎麼用」（window.__ntWater.run()）。
   - 等人動手的時候沒有任何計算在跑，光圈和示範的一筆動四次就停在那裡（後面有模糊，一直動會一直重算）；結束後整層連同引擎一起移除。 */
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

  /* ---------- 水波的亮邊：只在擴散、聚攏時畫 ---------- */
  const VS = '#version 300 es\nin vec2 a;uniform vec4 b;uniform vec2 s;out vec2 p;void main(){p=mix(b.xy,b.zw,a);vec2 c=p/s*2.-1.;gl_Position=vec4(c.x,-c.y,0,1);}';
  /* 水波：只有一圈亮邊和暗邊，像光在水面上折了一下 */
  const FR = `#version 300 es
precision highp float;in vec2 p;out vec4 o;uniform vec4 R;uniform vec3 A;uniform float dk,wv;
void main(){vec2 q=p-R.xy;float an=atan(q.y,q.x);float d=length(q)-R.z+(sin(an*6.+R.z*.012)+.6*sin(an*11.-R.z*.02))*wv,w=1.+R.z*.02;float e=0.,m=0.;
  for(int i=0;i<2;i++){float x=d+float(i)*46.;float f=(1.-float(i)*.55);e+=f*exp(-x*x/(14.+w*7.));m+=f*exp(-(x-12.)*(x-12.)/(60.+w*14.));}
  vec2 u=(p-R.xy)/max(length(p-R.xy),1.);float l=.55+.45*dot(u,normalize(vec2(-.5,-.85)));
  vec3 c=mix(A,vec3(1.),l*.75);float a=clamp(e*(.35+.55*l),0.,1.)*R.w;float s=m*.16*R.w*(1.-dk*.4);o=vec4(c*a+vec3(.28,.2,.06)*s*(1.-a),a+s*(1.-a));}`;

  let gl, cv, prr, UR;
  const mk = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); return p; };
  const loc = (p, L) => Object.fromEntries(L.map(n => [n, gl.getUniformLocation(p, n)]));
  function setup() {
    cv = D.createElement('canvas'); cv.id = 'ntWater'; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:71;pointer-events:none';
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) { cv = null; return; }
    try { prr = mk(VS, FR); } catch (e) { console.warn('[引導]', e); gl = cv = null; return; }
    UR = loc(prr, ['b', 's', 'R', 'A', 'dk', 'wv']);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); D.body.append(cv); size();
  }
  const size = () => { if (!cv) return; const k = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(innerWidth * k); cv.height = Math.round(innerHeight * k); };
  /* 顏色跟著現在的外觀：白金、黑金用金色，其他外觀用它自己的重點色 */
  const tint = () => { const r = SHELL ? D.documentElement : D.documentElement, gold = r.classList.contains('gd') && !r.dataset.lk, P = window.__v5PalNow && window.__v5PalNow(), cs = getComputedStyle(D.body), pl = window.__ntPLook, a = pl && pl.now && pl.now() === 'custom' ? pl.custom().a : cs.getPropertyValue('--acc').trim() || '#b48f55';
    const dark = P ? P.dark : r.classList.contains('gdK') || r.classList.contains('lnDk'); if (gold || (!P && !/^#/.test(a))) return { A: hexv('#f1dba8'), B: hexv('#b98a35'), on: '#2a1f0a', dk: dark ? 1 : 0 };
    const g2 = P ? P.g2 : a, m = hexv(g2), L = .3 * m[0] + .59 * m[1] + .11 * m[2]; return { A: m.map(v => lerp(v, 1, L < .2 ? .22 : .45)), B: m, on: L > .42 ? '#231a0a' : '#fff', dk: dark ? 1 : 0 }; };

  /* ---------- 夢境：四層模糊疊起來，離焦點越遠越糊、越亮，中間沒有邊 ---------- */
  let S = null;
  const alive = s => S === s && !s.end, nap = d => new Promise(ok => setTimeout(ok, d));
  const EDGE = [[-4, 70], [40, 170], [130, 360], [300, 780]], STOP = [0, .04, .16, .35, .5, .65, .84, .96, 1].map((v, i) => [i / 8, v]);   /* 每一層從離焦點多遠開始、到多遠全滿（前一層快滿了下一層才開始，清楚的和糊的才不會疊成兩個影子）；中間照 S 曲線，才看不出邊 */
  function hole(s, x, y, rx, ry, a) {   /* a：水波多明顯（停著的時候 0） */
    s.x = x; s.y = y; s.rx = rx; s.ry = ry; const u = Math.min(1, Math.max(innerWidth, innerHeight) / 1280);
    s.veil.forEach((v, i) => { if (s.lite && s.moving && i !== 2) return; const [e0, e1] = s.lite && s.moving ? [0, 420] : EDGE[i], A = rx + e1 * u, B = ry + e1 * u, p = Math.max(0, (rx + e0 * u) / A), m = `radial-gradient(ellipse ${A.toFixed(1)}px ${B.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px,` + STOP.map(([t, o]) => `rgba(0,0,0,${o}) ${((p + (1 - p) * t) * 100).toFixed(2)}%`).join(',') + ')'; v.style.webkitMaskImage = m; v.style.maskImage = m; });
    ring(s, x, y, Math.max(rx, ry), a);
  }
  function ring(s, x, y, r, a) {
    if (!gl || (a < .01 && !s.wet)) return; s.wet = a >= .01; const w = innerWidth, h = innerHeight, z = r + 90; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (a < .01) return;
    gl.useProgram(prr); gl.uniform2f(UR.s, w, h); gl.uniform3fv(UR.A, s.c.A); gl.uniform1f(UR.dk, s.c.dk); gl.uniform1f(UR.wv, Math.min(2, r * .004) * a); gl.uniform4f(UR.b, Math.max(0, x - z), Math.max(0, y - z), Math.min(w, x + z), Math.min(h, y + z)); gl.uniform4f(UR.R, x, y, r, a * .55); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /* 一段動作：慢的那一格不跳過，照順序走完；裝置跟不上，動的時候就只留一層模糊，停下來再補齊 */
  const over = (s, d, f) => new Promise(ok => { const n = s.mv = (s.mv || 0) + 1; moving(s, 1);
    let k = 0, prev = 0; const go = now => { if (S !== s || s.mv !== n) return ok(); const gap = prev ? now - prev : 16; prev = now; s.slow = gap > 45 ? s.slow + 1 : Math.max(0, s.slow - 1); if (s.slow > 7 && !s.lite) { s.lite = 1; s.box.classList.add('lite'); } k = Math.min(1, k + Math.min(gap, 50) / d); f(k); if (k < 1) return requestAnimationFrame(go); moving(s, 0); if (s.lite) hole(s, s.x, s.y, s.rx, s.ry, 0); ok(); }; requestAnimationFrame(go); });
  const moving = (s, v) => { s.moving = v; s.box.classList.toggle('mv', !!v); };
  const far = (x, y) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40, mist = (s, v) => s.veil.forEach(e => { e.style.opacity = v; e.style.visibility = v > 0 ? '' : 'hidden'; });
  /* 霧散開：從按下去的地方化開，到整個畫面都清楚 */
  async function open(s) {
    s.box.classList.remove('go', 'idle'); s.say.classList.remove('on'); if (!s.fog) return; s.fog = 0; const { x, y, rx, ry } = s, R = far(x, y); if (RM.matches) { mist(s, 0); await nap(180); return; }
    await over(s, 760, k => { const e = 1 - Math.pow(1 - k, 2.4); hole(s, x, y, rx + (R - rx) * e, ry + (R - ry) * e, Math.min(1, k * 6) * (k > .6 ? (1 - k) / .4 : 1)); mist(s, k < .35 ? 1 : 1 - (k - .35) / .65); }); if (S === s && !s.fog) mist(s, 0);
  }
  /* 霧聚攏到 t：還沒有霧就從四周漫進來，已經有霧就直接飄過去 */
  async function dream(s, t) {
    const was = s.fog, R = far(t.x, t.y), a = was ? { x: s.x, y: s.y, rx: s.rx, ry: s.ry } : { x: t.x, y: t.y, rx: R, ry: R }; s.fog = 1; if (RM.matches) { mist(s, 1); hole(s, t.x, t.y, t.rx, t.ry, 0); await nap(180); return; }
    await over(s, was ? 620 : 900, k => { const e = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; hole(s, lerp(a.x, t.x, e), lerp(a.y, t.y, e), lerp(a.rx, t.rx, e), lerp(a.ry, t.ry, e), 0); mist(s, was ? 1 : Math.min(1, k * 1.8)); });
  }

  /* ---------- 等人動手 ---------- */
  const at = r => { if (!r) return null; const R = Math.max(30, Math.hypot(r.w, r.h) / 2 + (r.w > r.h * 1.6 ? 4 : 10)); return { x: r.x, y: r.y, rx: R, ry: R, R, e: r.e }; };
  async function find(s, f) { let a = null, n = 0; for (let i = 0; i < 40 && alive(s); i++) { const b = at(f()); if (a && b && Math.hypot(a.x - b.x, a.y - b.y) < 1 && Math.abs(a.R - b.R) < 1) { if (++n > 1) return b; } else n = 0; a = b; await nap(45); } return a; }
  const bump = e => { try { const w = e.ownerDocument.defaultView; w.__ntBump && w.__ntBump(e); } catch (x) {} };
  const press = e => { try { e && e.click(); } catch (x) {} };
  const letters = (e, text) => { e.innerHTML = [...text].map((c, i) => `<i style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</i>`).join(''); void e.offsetWidth; };
  function place(s, t, text) {   /* 字放在焦點上面或下面，靠邊自己移進來 */
    const b = s.btn, w = s.say; b.setAttribute('aria-label', text || (t.e.textContent || '').trim() || '拍照'); b.style.cssText = `left:${t.x - t.rx}px;top:${t.y - t.ry}px;width:${t.rx * 2}px;height:${t.ry * 2}px;--z:${(1 + 26 / t.rx).toFixed(3)}`;
    if (w.dataset.t !== text) { w.dataset.t = text; letters(w, text); } const W2 = w.offsetWidth / 2, up = t.up !== undefined ? t.up : t.y > innerHeight / 2; w.style.left = clamp(t.x, W2 + 18, innerWidth - W2 - 18) + 'px'; w.style.top = clamp(up ? t.y - t.ry - 40 : t.y + t.ry + 40, 34, innerHeight - 34) + 'px';
  }
  const show = (s, t, text, kind) => { s.kind = kind; s.text = text; place(s, t, text); s.box.classList.toggle('ink', kind === 'ink'); s.box.classList.add('go'); void s.say.offsetWidth; s.say.classList.add('on'); s.said.push(text); };
  /* 按一個真的鍵（或引導自己的鍵）：f 每次重新找位置，轉向也跟得上 */
  async function tap(s, f, text, view) {
    const t = await find(s, f); if (!alive(s) || !t) return false; s.f = f; s.t = t; s.hit = 0; const wait = new Promise(ok => s.go = ok); show(s, t, text, 'tap'); s.view = view; dream(s, view ? view(t) : t).then(() => { if (alive(s) && !s.hit) { s.box.classList.add('idle'); s.fix = setTimeout(() => refit(s), 260); } }); s.btn.focus({ preventScroll: true });
    await wait; clearTimeout(s.fix); s.f = null; s.box.classList.remove('go', 'idle'); s.say.classList.remove('on'); if (!alive(s)) return false; bump(s.t.e); s.n++; return true;
  }
  /* 版面動了（轉向、改視窗大小、鍵晚一點才定位）就跟過去 */
  function refit(s) { if (!alive(s) || !s.f || !s.box.classList.contains('go')) return; const t = at(s.f()); if (!t) return; const o = s.t; if (Math.hypot(o.x - t.x, o.y - t.y) < 1 && Math.abs(o.R - t.R) < 1) return; s.t = t; s.mv++; moving(s, 0); place(s, t, s.text); const v = s.view ? s.view(t) : t; hole(s, v.x, v.y, v.rx, v.ry, 0); s.box.classList.add('idle'); }
  /* 看結果：看完自己往下；想快一點就點一下 */
  const look = (s, d) => new Promise(ok => { s.kind = 'look'; const t = setTimeout(() => s.go(), d); s.go = () => { clearTimeout(t); ok(); }; });

  /* ---------- 老師的畫面：上課那個引擎，內容是寫好的 ---------- */
  /* 例子是寫死的，人人都看得懂、不偏哪一科；不拿使用者的上課紀錄或檔案 */
  const ASK = { say: '為什麼會下雨？', frames: [{ say: '水被曬成水氣，升上去變成雲，太重就掉下來。', show: { a: { kind: 'water_cycle' } } }] };
  const SHOT = { frames: [{ say: '數字越小越酸，三個裡面檸檬最酸。', show: { a: { kind: 'ph', pH: 2 } } }] };
  const area = () => { const w = innerWidth, h = innerHeight, n = Math.min(w, h) < 600; return { l: n ? 8 : 40, t: n ? 96 : 104, w: w - (n ? 16 : 80), h: h - (n ? 210 : 200) }; };
  function engine(s) {   /* 一開始就在底下先載好，按下去才不用等 */
    let bg = '', q = ''; try { const d = W('T').document, o = d.getElementById('sbOv'), f = o && o.querySelector('iframe'); q = f ? new URL(f.src).search : ''; bg = o && o.style.background || ''; } catch (e) {}
    const P = new URLSearchParams(q), A = area(), k = clamp(Math.min(A.w / 1280, A.h / 800), .62, 1); if (!P.has('dk') && s.c.dk) { P.set('dk', 1); P.set('lum', '.03'); } bg = P.get('bg') || bg || (s.c.dk ? '#14120e' : '#fbf9f4'); if (s.c.dk) P.set('bg', bg); P.set('nosub', 1); s.W = Math.round(A.w / k); s.H = Math.round(A.h / k); P.set('w', s.W); P.set('h', s.H);
    s.bg = bg; s.stage.style.background = bg; const f = s.fr = D.createElement('iframe'); f.title = '老師的畫面'; f.tabIndex = -1; f.src = 'mixa/engine.html?' + P; f.style.cssText = `left:${A.l}px;top:${A.t}px;width:${s.W}px;height:${s.H}px;transform:scale(${k})`;
    s.msg = e => { if (e.source !== f.contentWindow) return; const m = e.data || {}; if (m.ev === 'ready') s.ready = 1; else if (m.ev === 'frame' && s.play) { const t = s.play.frames[m.fi]; if (t && t.say) s.cap.textContent = t.say; s.cap.classList.toggle('on', !!(t && t.say) || s.cap.classList.contains('on')); } else if (m.ev === 'end' && s.play && s.endp) s.endp(); }; addEventListener('message', s.msg); s.stage.prepend(f);
  }
  /* 圖卡、底色跟上課時一模一樣：外觀的樣式只放在學習頁那個引擎裡，抄一份過來 */
  function dress(s) {
    try { const w = W('T'), d = w.document, c = w.getComputedStyle(d.body); s.stage.style.background = ''; for (const k of ['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition']) s.stage.style[k] = c[k]; if (/, 0\)$/.test(c.backgroundColor) && c.backgroundImage === 'none') s.stage.style.backgroundColor = s.bg;
      const f = d.querySelector('#sbOv iframe'), a = f && f.contentDocument, b = s.fr.contentDocument; if (!a || a === b) return; b.documentElement.className = a.documentElement.className; b.documentElement.style.cssText = a.documentElement.style.cssText; b.body.className = a.body.className; for (const e of a.querySelectorAll('style[id]')) { if (e.id === 'dkAuto') continue; const t = e.__src || e.textContent; let n = b.getElementById(e.id); if (n && n.__src === t) continue; if (!n) { n = b.createElement('style'); n.id = e.id; } n.textContent = t; b.head.append(n); }   /* 深色時引擎自己會換顏色，所以抄原稿，不抄換過的；抄過一樣的就不再抄 */ } catch (e) {}
  }
  async function teach(s, P) { for (let i = 0; i < 160 && !s.ready && alive(s); i++) await nap(50); if (!alive(s) || !s.ready) return; dress(s); s.play = P; const end = new Promise(ok => s.endp = ok); s.fr.contentWindow.postMessage({ cmd: 'play', id: 'w', spec: { title: '', frames: P.frames } }, '*'); s.fr.classList.add('on'); let skip; s.kind = 'look'; const cut = new Promise(ok => { s.go = ok; });
    await Promise.race([cut, Promise.race([end, nap(9000)]).then(() => nap(1500))]); s.play = null; }
  const stage = (s, k) => { const was = s.sk || ''; s.sk = k; clearTimeout(s.off); s.stage.className = 's' + (k ? ' on ' + k : was ? ' ' + was : ''); s.box.classList.toggle('lt', k === 'note'); if (!k) s.off = setTimeout(() => { s.stage.className = 's'; }, 450);   /* 收的時候內容跟著一起淡掉，不可以先抽走（深色外觀會從白紙硬切成黑） */ if (!k) { s.q.className = 'q'; s.cap.className = 'c'; s.fr && s.fr.classList.remove('on'); s.photo.className = 'p'; } };

  /* 一、說一句 */
  async function speak(s) {
    if (!await tap(s, mic, '說說看')) return; letters(s.q, ASK.say); dress(s); stage(s, 'eng'); s.q.className = 'q on'; await open(s); await nap(240); if (!alive(s)) return; s.q.classList.add('up'); await teach(s, ASK);
  }
  /* 二、拍題目 */
  const PIC = '<svg viewBox="0 0 360 250"><rect width="360" height="250" rx="10" fill="#fffdf8"/><g stroke="#26221b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M36 142c4-34 28-46 44-44 18 2 32 18 36 34 8 4 10 12 4 16-8 30-28 40-46 38-18-1-32-14-36-30-9-3-9-11-2-14z" fill="#f6d64a"/><path d="M78 97c2-14 12-21 25-20-1 13-11 20-25 20z" fill="#7fb069"/><path d="M150 98h60l-7 88h-46z" fill="#fff"/><path d="M153 122c18-7 36 7 54 0l-5 62h-44z" fill="#e8f0f6" stroke="none"/><rect x="244" y="128" width="84" height="56" rx="16" fill="#a9d8cf"/><path d="M264 156h44" fill="none"/></g><g fill="#fff" stroke="#26221b" stroke-width="2.500"><circle cx="318" cy="112" r="10"/><circle cx="296" cy="102" r="7"/></g><g fill="#26221b" font-family="Noto Sans TC,PingFang TC,sans-serif"><text x="28" y="50" font-size="22">哪一個最酸？</text><g font-size="18" text-anchor="middle"><text x="77" y="222">檸檬</text><text x="180" y="222">牛奶</text><text x="286" y="222">肥皂水</text></g></g></svg><b></b>';
  async function shoot(s) {
    if (!await tap(s, plus, '拍一題')) return; dress(s); stage(s, 'cam'); s.photo.innerHTML = PIC; s.photo.className = 'p on'; await nap(60);
    if (!await tap(s, () => seen(s.shut), '', t => { const r = s.photo.getBoundingClientRect(), a = r.top, b = t.y + t.R; return { x: t.x, y: (a + b) / 2, rx: r.width / 2 + 20, ry: (b - a) / 2 + 10 }; })) return; s.photo.classList.add('snap'); stageEng(s); await open(s); s.photo.classList.add('up'); await nap(260); if (alive(s)) await teach(s, SHOT);
  }
  const stageEng = s => { s.sk = 'eng'; s.stage.className = 's on eng'; };

  /* ---------- 紙：引導自己鋪的一張，不是他的筆記本 ---------- */
  const G = { H: [[[.12, .16], [.13, .7], [.12, 1.26]], [[.74, .16], [.73, .7], [.75, 1.26]], [[.13, .72], [.74, .7]]], 2: [[[.12, .45], [.2, .22], [.45, .14], [.68, .28], [.66, .55], [.4, .9], [.12, 1.25], [.8, 1.22]]], O: [[[.5, .15], [.2, .3], [.08, .72], [.2, 1.14], [.5, 1.27], [.82, 1.12], [.94, .7], [.8, .3], [.47, .16]]], 水: [[[.5, .1], [.5, .6], [.51, 1.24], [.37, 1.12]], [[.1, .5], [.42, .46], [.32, .78], [.06, 1.06]], [[.86, .32], [.72, .46], [.56, .56]], [[.56, .56], [.74, .86], [.98, 1.08]]] };
  const word = (t, x, y, k) => [...t].flatMap((c, i) => (G[c] || []).map(q => q.map(([a, b]) => [x + (i * .92 + a) * k, y + b * k])));
  /* 不可以開 desynchronized（低延遲）：Chrome 規定透明的低延遲畫布上面不能有別的元件，這張紙上面有光暈、字和模糊，瀏覽器一把它交給螢幕直接疊，整塊就變黑（12/27 Richard 截到的） */
  function sheet(s) { const c = s.ink, k = Math.min(devicePixelRatio || 1, 2), r = s.paper.getBoundingClientRect(); c.width = r.width * k; c.height = r.height * k; const g = s.g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -r.left * k, -r.top * k); g.lineCap = g.lineJoin = 'round'; }
  /* 一筆：點和點的中間用曲線接，粗細跟著壓力（沒有壓力就跟著快慢） */
  const seg2 = (g, a, b, c, w) => { g.lineWidth = w; g.beginPath(); g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2); g.stroke(); };
  const curve = P => { const O = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let t = 0; t < 1; t += .125) { const f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); O.push([f(0), f(1)]); } } O.push(P[P.length - 1]); return O; };
  async function hand(s, L, col, w, v) { for (const q of L) { const P = q.length < 4 && q[0][1] === undefined ? q : curve(q); let i = 1; while (i < P.length - 1 && alive(s)) { s.g.strokeStyle = col; for (let n = 0; n < v && i < P.length - 1; n++, i++) seg2(s.g, P[i - 1], P[i], P[i + 1], w); await new Promise(requestAnimationFrame); } } }
  /* 讓人在紙上動手。ghost：示範的一筆，自己慢慢畫出來給人看；ok(全部的筆畫) 回傳真才往下 */
  function ink(s, t, text, ghost, col, w, ok) {
    return new Promise(done => {
      const L = []; let cur = null, tm = 0; const A = s.ghost; A.setAttribute('d', 'M' + curve(ghost).map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')); const len = A.getTotalLength(); A.style.setProperty('--n', len); A.style.stroke = col;
      show(s, t, text, 'ink'); s.f = null; s.t = t; dream(s, t).then(() => alive(s) && s.kind === 'ink' && s.box.classList.add('idle'));
      const end = v => { clearTimeout(tm); s.pen = null; s.box.classList.remove('go', 'idle', 'ink'); s.say.classList.remove('on'); if (v) s.n++; done(v ? L : null); }; s.go = () => end(false);
      s.pen = (e, k) => {
        if (k === 0) { clearTimeout(tm); cur = [[e.clientX, e.clientY]]; cur.w = w; L.push(cur); s.box.classList.add('wrote'); s.g.fillStyle = s.g.strokeStyle = col; s.g.beginPath(); s.g.arc(e.clientX, e.clientY, w * .5, 0, 7); s.g.fill(); return; } if (!cur) return;
        if (k === 1) { for (const q of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const p = [q.clientX, q.clientY], o = cur[cur.length - 1], d = Math.hypot(p[0] - o[0], p[1] - o[1]); if (d < 1) continue; const to = q.pointerType === 'pen' && q.pressure ? w * (.45 + q.pressure * 1.1) : w * clamp(1.25 - d / 60, .6, 1.15); cur.w += (to - cur.w) * .3; cur.push(p); const n = cur.length; s.g.strokeStyle = col; if (n > 2) seg2(s.g, cur[n - 3], cur[n - 2], cur[n - 1], cur.w); } return; }
        cur = null; tm = setTimeout(() => { if (ok(L)) end(true); else s.box.classList.remove('wrote'); }, text === '圈起來' ? 120 : 900); };
    });
  }
  const size2 = q => q.reduce((n, p, i) => i ? n + Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) : 0, 0);
  /* 三、寫 */
  async function write(s) {
    const notes = () => seen(seg('N')); if (!await tap(s, notes, '')) return; press(seg('N')); stage(s, 'note'); sheet(s); await open(s); await nap(200); if (!alive(s)) return;
    const w = innerWidth, h = innerHeight, x = w / 2, y = h * .5, a = Math.min(190, w * .2), wave = Array.from({ length: 17 }, (_, i) => [x - a + a * i / 8, y - Math.sin(i / 16 * Math.PI * 2) * 46]);
    const L = await ink(s, { x, y, rx: Math.min(330, w * .36), ry: Math.min(170, h * .22), up: true }, '寫寫看', wave, '#22201b', 3.4, L => L.reduce((n, q) => n + size2(q), 0) > 60); if (!L) return; await open(s); await nap(500);
  }
  /* 四、圈起來 */
  async function circle(s) {
    if (!await tap(s, () => q('N', 'button[aria-label="AI 筆"]') || q('N', '#nqAI'), 'AI 筆')) return; const w = innerWidth, h = innerHeight, k = Math.min(84, w / 9), W2 = 1.25 * k, x = w / 2, y = h * .4;
    s.ink.animate([{ opacity: 1 }, { opacity: 0 }], 220); await nap(200); s.g.save(); s.g.setTransform(1, 0, 0, 1, 0, 0); s.g.clearRect(0, 0, s.ink.width, s.ink.height); s.g.restore(); const c = { x, y: y + .7 * k, rx: W2 + 70, ry: k + 50, up: false }; dream(s, c); await hand(s, [...word('H', x - W2, y, k), ...word('2', x - .3 * k, y + .78 * k, k * .55), ...word('O', x + .28 * k, y, k)], '#22201b', k * .05, 3); if (!alive(s)) return;
    const ac = 'rgb(' + s.c.B.map(v => Math.round(v * 255)) + ')', ring = Array.from({ length: 25 }, (_, i) => { const t = -1.9 + i / 24 * 6.5; return [c.x + Math.cos(t) * (W2 + 26), c.y + Math.sin(t) * (k * .92) + i * .3]; });
    const hits = L => { const P = L.flat(), xs = P.map(p => p[0]), ys = P.map(p => p[1]); return L.some(q => size2(q) > W2) && Math.min(...xs) < c.x && Math.max(...xs) > c.x && Math.min(...ys) < c.y + k && Math.max(...ys) > c.y - k; };
    const L = await ink(s, c, '圈起來', ring, ac, 4, hits); if (!L) return; s.box.classList.add('think'); await open(s); await nap(420); s.box.classList.remove('think'); if (!alive(s)) return;
    s.glow.style.cssText = `left:${x}px;top:${y + k * 2.9}px;width:${k * 5.4}px;height:${k * 3}px`; s.glow.classList.add('on'); await hand(s, word('水', x - .7 * k, y + k * 2.05, k * 1.35), ac, k * .075, 3); await look(s, 1900); s.glow.classList.remove('on');
  }
  /* 五、原本的筆記搬過來（12/27）：按檔案夾，停在「從其他 App 搬過來」那一頁。沒有要搬的按跳過，或直接去別的地方 */
  async function bring(s) {
    const g = () => seen($('bFolder')); if (!g() || !await tap(s, g, '舊筆記搬過來')) return; press($('bFolder')); for (let i = 0; i < 60 && alive(s); i++) { const w = W('N'); if (w && w.__ntFiles && w.__ntFiles.shown() && w.__ntMove && w.__ntFilesApi) { w.__ntFilesApi.go('move'); break; } await nap(50); } s.stay = 1; await nap(300);
  }

  /* ---------- 路線 ---------- */
  const seg = m => D.querySelector('#seg button[data-m=' + m + ']'), mic = () => q('T', '#vbtn'), plus = () => q('T', '#inkBar button[data-t=add]') || q('T', '#v15plus') || byText('T', 'button[aria-label^="加"]', '') || q('T', '#v15kb button:not(#vbtn)');
  const home = async s => { stage(s, ''); if (SHELL && !D.body.classList.contains('L')) { press(seg('L')); await nap(420); } };

  /* ---------- 開始、結束 ---------- */
  const CSS = `#ntG{position:fixed;inset:0;z-index:70;touch-action:none;user-select:none;-webkit-user-select:none;--fg:#1d1a15;--h:255,252,245}#ntG.dk:not(.lt){--fg:#fff;--h:14,13,16}#ntG.dk.lt .v{background:none}#ntG>*,#ntG .s>*{position:absolute}
  #ntG .v{inset:0;pointer-events:none}#ntG .v1{-webkit-backdrop-filter:blur(2px)!important;backdrop-filter:blur(2px)!important}#ntG .v2{background:rgba(var(--h),.1);-webkit-backdrop-filter:blur(6px)!important;backdrop-filter:blur(6px)!important}#ntG .v3{background:rgba(var(--h),.24);-webkit-backdrop-filter:blur(16px) saturate(1.3)!important;backdrop-filter:blur(16px) saturate(1.3)!important}#ntG .v4{background:rgba(var(--h),.3);-webkit-backdrop-filter:blur(40px) saturate(1.7)!important;backdrop-filter:blur(40px) saturate(1.7)!important}
  #ntG.lite.mv :is(.v1,.v2,.v4){display:none}#ntG.lite.mv .v3{background:rgba(var(--h),.5)}
  #ntG .b{display:none;padding:0;border:0;border-radius:50%;background:none;outline:0;cursor:pointer;-webkit-tap-highlight-color:transparent}#ntG.go:not(.ink) .b{display:block}
  #ntG .b::before,#ntG .b::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid var(--ac);opacity:0}#ntG.idle .b::before{opacity:.6;animation:ntGr 2.4s cubic-bezier(.2,.6,.4,1) 4}#ntG.idle .b::after{animation:ntGr 2.4s cubic-bezier(.2,.6,.4,1) .5s 4}#ntG.no .b::before,#ntG.no .b::after{animation-duration:.7s}
  @keyframes ntGr{0%{transform:scale(1);opacity:.8}70%,100%{transform:scale(var(--z,1.7));opacity:0}}
  #ntG .t{translate:-50% -50%;white-space:nowrap;pointer-events:none;color:var(--fg);font:650 26px/1.2 "Noto Sans TC","PingFang TC",system-ui,sans-serif;letter-spacing:.03em}#ntG :is(.t,.q) i{display:inline-block;font-style:normal;opacity:0;transform:translateY(12px);transition:opacity .16s,transform .16s}#ntG :is(.t,.q).on i{opacity:1;transform:none;transition:opacity .24s calc(var(--i)*var(--sp,26ms) + 260ms),transform .5s cubic-bezier(.2,1.4,.4,1) calc(var(--i)*var(--sp,26ms) + 260ms)}
  #ntG .t:empty::before{display:none}#ntG .t::before{content:"";position:absolute;inset:-34px -80px;z-index:-1;background:radial-gradient(closest-side,rgba(var(--h),.8),rgba(var(--h),.55) 45%,rgba(var(--h),.18) 75%,rgba(var(--h),0));opacity:0;transition:opacity .3s .15s}#ntG .t.on::before{opacity:1}
  #ntG .k{left:18px;bottom:calc(14px + env(safe-area-inset-bottom));min-width:64px;height:44px;border:0;background:none;color:var(--fg);opacity:.62;font:500 15px/1 "Noto Sans TC","PingFang TC",system-ui,sans-serif;cursor:pointer}
  #ntG .s{inset:0;opacity:0;visibility:hidden;transition:opacity .4s,visibility 0s .4s}#ntG .s.on{opacity:1;visibility:visible;transition:opacity .4s}#ntG .s.note{background:none!important}#ntG.dk .s iframe{mix-blend-mode:lighten}#ntG .s iframe{border:0;transform-origin:0 0;pointer-events:none;opacity:0;transition:opacity .35s}#ntG .s.eng iframe.on{opacity:1}
  #ntG .q{left:0;right:0;top:0;text-align:center;color:var(--fg);font:700 clamp(28px,4.4vw,46px)/1.2 "Noto Sans TC","PingFang TC",system-ui,sans-serif;transform:translateY(38vh);--sp:70ms;transition:transform .7s cubic-bezier(.3,.9,.2,1)}#ntG .q.up{transform:translateY(34px) scale(.62)}#ntG .s:not(.eng) .q{display:none}
  #ntG .c{left:24px;right:24px;bottom:calc(52px + env(safe-area-inset-bottom));text-align:center;color:var(--fg);opacity:0;transition:opacity .35s;font:500 clamp(17px,2vw,21px)/1.5 "Noto Sans TC","PingFang TC",system-ui,sans-serif}#ntG .c.on{opacity:.86}
  #ntG .p{left:50%;top:42%;width:min(420px,78vw);opacity:0;transform:translate(-50%,-50%) scale(.9);transition:transform .6s cubic-bezier(.3,.9,.2,1),opacity .3s;filter:drop-shadow(0 14px 30px rgba(0,0,0,.18))}#ntG .p svg{display:block;width:100%}#ntG .p.on{opacity:1;transform:translate(-50%,-50%)}#ntG .p.up{transform:translate(-50%,calc(-42vh + 50px - 50% + 6px)) scale(.27)}#ntG .p b{position:absolute;inset:0;border-radius:10px;background:#fff;opacity:0;pointer-events:none}#ntG .p.snap b{animation:ntGf .5s}@keyframes ntGf{0%{opacity:.95}100%{opacity:0}}
  #ntG .h{left:50%;bottom:calc(8vh + env(safe-area-inset-bottom));width:70px;height:70px;margin-left:-35px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px var(--ac),inset 0 0 0 3px #fff,0 6px 20px rgba(0,0,0,.2);display:none}#ntG .cam .h{display:block}
  #ntG .n{left:20px;right:20px;top:80px;bottom:0;display:none;overflow:hidden;border-radius:4px 4px 0 0;background:#fcfaf5 linear-gradient(#0000 calc(100% - 1px),#e9e1d2 0) 0 0/56px 56px;box-shadow:0 0 0 1px #ece5d8}#ntG .n::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0000 calc(100% - 1px),#e9e1d2 0) 0 0/56px 56px}#ntG .note .n{display:block}#ntG .n canvas{position:absolute;inset:0;width:100%;height:100%}
  #ntG .g{inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;opacity:0;transition:opacity .25s}#ntG.ink.idle .g{opacity:.42}#ntG.ink.wrote .g{opacity:0!important}#ntG .g path{fill:none;stroke-width:4;stroke-linecap:round;stroke-dasharray:var(--n);stroke-dashoffset:var(--n)}#ntG.ink.idle:not(.wrote) .g path{animation:ntGd 2.6s cubic-bezier(.5,.1,.3,1) 4;stroke-dashoffset:0}@keyframes ntGd{0%{stroke-dashoffset:var(--n);opacity:1}62%{stroke-dashoffset:0;opacity:1}85%,100%{stroke-dashoffset:0;opacity:0}}#ntG.ink{cursor:crosshair}
  #ntG .o{translate:-50% -50%;pointer-events:none;opacity:0;scale:.7;transition:opacity .5s,scale .7s cubic-bezier(.2,1.2,.4,1);background:radial-gradient(closest-side,color-mix(in srgb,var(--ac) 34%,transparent),transparent)}#ntG .o.on{opacity:1;scale:1}#ntG.think .n canvas{animation:ntGt .42s ease-in-out infinite alternate}@keyframes ntGt{to{opacity:.55}}
  .ntPh#ntG .t{font-size:23px}
  @media(prefers-reduced-motion:reduce){#ntG.idle .b::before{animation:none;opacity:.9}#ntG .b::after{display:none}#ntG :is(.t,.q) i{transform:none!important}#ntG.ink.idle:not(.wrote) .g path{animation:none;stroke-dashoffset:0}}`;
  const wins = () => [...new Set([window, W('T'), W('N')])].filter(Boolean), hush = v => { for (const w of wins()) try { w.document.documentElement.classList.toggle('ntFlowing', v); } catch (e) {} };
  async function stop() { const s = S; if (!s || s.end) return; s.end = 1; s.kind = ''; s.pen = null; s.go && s.go(); s.box.classList.remove('go', 'idle', 'ink'); s.say.classList.remove('on'); await home(s); if (S === s) { s.fog = s.fog || 0; await open(s); fin(s); } }
  function fin(s) {
    if (S !== s) return; S = null; clearTimeout(s.fix); removeEventListener('message', s.msg); s.box.remove(); if (gl) { const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } if (cv) cv.remove(); cv = gl = null; hush(false); if (!s.end) { ls('nt_told', '1'); for (const w of wins()) try { w.document.documentElement.classList.add('ntSeen'); } catch (e) {} } removeEventListener('resize', s.rs); removeEventListener('keydown', s.key, true); ls(KEY, '1'); s.done({ n: s.n, say: s.said, cut: !!s.end });
  }
  function run() {
    if (S) return Promise.resolve(null); ls('nq:onboard1', '1');   /* 筆記頁原本那張「1 / 2 下一個」的說明卡不用再跳 */
    if (!$('ntWaterCss')) { const c = D.createElement('style'); c.id = 'ntWaterCss'; c.textContent = CSS; D.head.append(c); } for (const w of wins()) try { if (!w.document.getElementById('ntWaterHush')) { const c = w.document.createElement('style'); c.id = 'ntWaterHush'; c.textContent = 'html.ntFlowing :is(#lnTip,#lnTell,#nqOnb){opacity:0!important;pointer-events:none!important}html.ntSeen #lnTip{display:none!important}'; w.document.head.append(c); } } catch (e) {}
    return new Promise(done => {
      const box = D.createElement('div'), s = S = { box, n: 0, slow: 0, fog: 0, said: [], c: tint(), done }; box.id = 'ntG'; box.className = (s.c.dk ? 'dk' : '') + (SHELL ? '' : ' ntPh'); box.style.setProperty('--ac', 'rgb(' + s.c.B.map(v => Math.round(v * 255)) + ')');
      box.innerHTML = '<div class="s"><div class="n"><canvas></canvas></div><div class="o"></div><div class="q"></div><div class="c" role="status"></div><div class="p"></div><div class="h"></div></div><div class="v v1"></div><div class="v v2"></div><div class="v v3"></div><div class="v v4"></div><svg class="g" aria-hidden="true"><path/></svg><div class="t" aria-hidden="true"></div><button class="b" type="button"></button><button class="k" type="button">跳過</button>';
      const $1 = x => box.querySelector(x); s.stage = $1('.s'); s.paper = $1('.n'); s.ink = $1('.n canvas'); s.glow = $1('.o'); s.q = $1('.q'); s.cap = $1('.c'); s.photo = $1('.p'); s.shut = $1('.h'); s.veil = [...box.querySelectorAll('.v')]; s.ghost = $1('.g path'); s.say = $1('.t'); s.btn = $1('.b'); s.skip = $1('.k');
      const hit = () => { if (!alive(s) || s.kind !== 'tap' || s.hit || !box.classList.contains('go')) return; s.hit = 1; s.go(); };
      /* 手指按下去就反應，不等放開；鍵盤 Enter 走 click。寫字的時候只認一隻手指或筆，手掌不算 */
      box.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target === s.skip) return; e.preventDefault(); if (s.kind === 'look') return s.go(); if (s.kind === 'ink') { if (s.pen && s.pid === undefined) { s.pid = e.pointerId; try { box.setPointerCapture(e.pointerId); } catch (x) {} s.pen(e, 0); } return; }
        const t = s.t; if (t && t.R && Math.hypot(e.clientX - t.x, e.clientY - t.y) < t.R + 14) return hit(); if (s.kind === 'tap') { box.classList.add('no'); clearTimeout(s.no); s.no = setTimeout(() => box.classList.remove('no'), 720); t && t.e && bump(t.e); } });
      box.addEventListener('pointermove', e => { if (e.pointerId === s.pid && s.pen) s.pen(e, 1); }); for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, e => { if (e.pointerId !== s.pid) return; s.pid = undefined; s.pen && s.pen(e, 2); });
      s.btn.onclick = e => { if (!e.detail) hit(); }; s.skip.onclick = () => stop(); s.key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); } else if (e.key === 'Enter' && s.kind === 'look') s.go(); }; addEventListener('keydown', s.key, true);
      s.rs = () => { size(); clearTimeout(s.fix); s.fix = setTimeout(() => refit(s), 60); setTimeout(() => refit(s), 500); if (s.fr) { const A = area(), k = Math.min(A.w / s.W, A.h / s.H); s.fr.style.left = A.l + (A.w - s.W * k) / 2 + 'px'; s.fr.style.top = A.t + 'px'; s.fr.style.transform = `scale(${k})`; } }; addEventListener('resize', s.rs);
      setup(); D.body.append(box); mist(s, 0); hush(true);
      (async () => { if (SHELL && !D.body.classList.contains('L')) { press(seg('L')); await nap(500); } engine(s);
        for (const f of SHELL ? [speak, shoot, write, circle, bring] : [speak, shoot]) { await f(s); if (!alive(s)) return; if (f !== write && !s.stay) await home(s); if (!alive(s)) return; }
        await open(s); const m = !s.stay && mic(); m && bump(m.e); fin(s); })().catch(e => { console.warn('[引導]', e); fin(s); });
    });
  }
  window.__ntWater = { run, stop, on: () => !!S, at: () => S && S.t && S.box.classList.contains('idle') ? { x: S.t.x, y: S.t.y, rx: S.t.rx, ry: S.t.ry, text: S.text, kind: S.kind } : null };

  /* ---------- 第一次打開：登入完、首頁排好、沒在上課才流 ---------- */
  const fresh = () => { if (ls(KEY) || ls('nt_told')) return false; try { return !W('T').__ntLine.items(4).some(t => t.note); } catch (e) { return true; } };
  let calm = 0, tries = 0; const watch = () => {
    if (ls(KEY) || S || ++tries > 1200) return; let ok = false; try { const w = W('T'), d = w.document, g = d.getElementById('ntGate'), b = d.body.classList, v = d.getElementById('vbtn'); ok = D.visibilityState === 'visible' && w.__ntLine && b.contains('u2home') && !b.contains('live') && !b.contains('quiet') && !(g && w.getComputedStyle(g).display !== 'none') && v && v.offsetWidth > 0 && !d.documentElement.classList.contains('ntBoot') && (!SHELL || (D.body.classList.contains('L') && !D.body.classList.contains('S') && $('cover').classList.contains('off') && W('N').__v5BarSize && q('N', 'nav button[aria-label="筆"]'))); } catch (e) {}
    calm = ok ? calm + 1 : 0; if (calm >= 4) { if (fresh()) run(); return; } setTimeout(watch, 250); };
  setTimeout(watch, 900);
})();
