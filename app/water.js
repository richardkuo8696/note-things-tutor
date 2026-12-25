/* 開場引導（12/25 Richard 第二版：外圍模糊、只留一個清楚的點，讓人去點；點下去像水波紋往外擴散，擴散完水波再聚到下一個點）。說明在 app/water.md。
   平板、桌面放在外框（app.html），手機放在 app-phone.html，兩邊同一份。
   - 一次只有一個點，旁邊幾個字。「邊聽邊寫」「檔案」點下去是真的切過去；麥克風、打字、拍題目只給波紋，不會真的開始錄音或跳出選單。
   - 點模糊的地方：那個點自己盪一下。「跳過」或 Esc 隨時離開。鍵盤 Enter 也能點。
   - 只有第一次會自己出現；之後在右上「更多」→「看一遍怎麼用」（window.__ntWater.run()）。
   - 等人點的時候沒有任何計算在跑，只有波紋在動的那半秒才逐格畫；結束後整層移除。 */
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
  for(int i=0;i<3;i++){float x=d+float(i)*22.;float f=(1.-float(i)*.3);e+=f*exp(-x*x/(5.+w*1.3));m+=f*exp(-(x-7.)*(x-7.)/(30.+w*3.));}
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
  const tint = () => { const r = SHELL ? D.documentElement : D.documentElement, gold = r.classList.contains('gd'), P = window.__v5PalNow && window.__v5PalNow(), cs = getComputedStyle(D.body), pl = window.__ntPLook, a = pl && pl.now && pl.now() === 'custom' ? pl.custom().a : cs.getPropertyValue('--acc').trim() || '#b48f55';
    const dark = P ? P.dark : r.classList.contains('gdK') || r.classList.contains('lnDk'); if (gold || (!P && !/^#/.test(a))) return { A: hexv('#f1dba8'), B: hexv('#b98a35'), on: '#2a1f0a', dk: dark ? 1 : 0 };
    const g2 = P ? P.g2 : a, m = hexv(g2), L = .3 * m[0] + .59 * m[1] + .11 * m[2]; return { A: m.map(v => lerp(v, 1, L < .2 ? .22 : .45)), B: m, on: L > .42 ? '#231a0a' : '#fff', dk: dark ? 1 : 0 }; };

  /* ---------- 模糊的外圍：中間一個清楚的圓，邊上帶幾圈漣漪 ---------- */
  let S = null;
  const alive = s => S === s && !s.end;
  function hole(s, x, y, r, a) {   /* a：漣漪多明顯（停著的時候 0） */
    s.x = x; s.y = y; s.r = r; const c = v => 'rgba(0,0,0,' + v.toFixed(3) + ')', f = 5 + a * 9, n = v => Math.max(0, v).toFixed(1) + 'px';
    const m = `radial-gradient(circle at ${x.toFixed(1)}px ${y.toFixed(1)}px,transparent ${n(r - f)},#000 ${n(r + f)}` + (a > .01 ? `,${c(1 - .8 * a)} ${n(r + 36)},#000 ${n(r + 58)},${c(1 - .5 * a)} ${n(r + 80)},#000 ${n(r + 104)}` : '') + ')';
    s.veil.style.webkitMaskImage = m; s.veil.style.maskImage = m; ring(s, x, y, r, a);
  }
  function ring(s, x, y, r, a) {
    if (!gl) return; const w = innerWidth, h = innerHeight, z = r + 40; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (a < .01) return;
    gl.useProgram(prr); gl.uniform2f(UR.s, w, h); gl.uniform3fv(UR.A, s.c.A); gl.uniform1f(UR.dk, s.c.dk); gl.uniform1f(UR.wv, Math.min(4, r * .011) * a); gl.uniform4f(UR.b, Math.max(0, x - z), Math.max(0, y - z), Math.min(w, x + z), Math.min(h, y + z)); gl.uniform4f(UR.R, x, y, r, a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /* 一段動作：慢的那一格不跳過，照順序走完；連續太慢，動的時候就先用淡色代替模糊，停下來再模糊 */
  const over = (s, d, f) => new Promise(ok => {
    let k = 0, prev = 0; const go = now => { if (S !== s) return ok(); const gap = prev ? now - prev : 16; prev = now; s.slow = gap > 45 ? s.slow + 1 : Math.max(0, s.slow - 1); if (s.slow > 7) s.veil.classList.add('lite'); k = Math.min(1, k + Math.min(gap, 50) / d); f(k); k < 1 ? requestAnimationFrame(go) : ok(); }; requestAnimationFrame(go); });
  const nap = d => new Promise(ok => setTimeout(ok, d));
  const far = (x, y) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 60;
  /* 往外擴散：點下去的地方清楚的圓一路推到畫面外 */
  async function spread(s) {
    const { x, y, r } = s, R = far(x, y); if (RM.matches) { s.veil.classList.add('off'); await nap(180); hole(s, x, y, R + 200, 0); return; }
    await over(s, 520, k => { const e = 1 - Math.pow(1 - k, 2.1); hole(s, x, y, r + (R - r) * e, Math.min(1, k * 7) * (k > .85 ? (1 - k) / .15 : 1)); }); if (S === s) hole(s, x, y, R + 200, 0);
  }
  /* 往內聚攏：水波從四周收到下一個點，收到底輕輕回彈 */
  async function gather(s, t) {
    if (RM.matches) { hole(s, t.x, t.y, t.R, 0); s.veil.classList.remove('off'); await nap(180); return; }
    const R = far(t.x, t.y); await over(s, 560, k => { if (s.hit) return; const e = 1 - Math.pow(1 - k, 3.2), b = k > .55 ? Math.sin((k - .55) / .45 * Math.PI) * 7 : 0; hole(s, t.x, t.y, t.R + (R - t.R) * (1 - e) - b, Math.min(1, k * 6) * (k > .5 ? (1 - k) * 2 : 1)); }); if (S === s && !s.hit) hole(s, t.x, t.y, t.R, 0);
  }

  /* ---------- 一個點：等到真的鍵停在定位，聚過去，等人點 ---------- */
  const at = r => r && { x: r.x, y: r.y, R: Math.max(30, Math.hypot(r.w, r.h) / 2 + (r.w > r.h * 1.6 ? 4 : 10)), e: r.e, h: r.h };
  async function find(s, f) { let a = null, n = 0; for (let i = 0; i < 36 && alive(s); i++) { const b = at(f()); if (a && b && Math.hypot(a.x - b.x, a.y - b.y) < 1 && Math.abs(a.R - b.R) < 1) { if (++n > 1) return b; } else n = 0; a = b; await nap(45); } return a; }
  const bump = e => { try { const w = e.ownerDocument.defaultView; w.__ntBump && w.__ntBump(e); } catch (x) {} };
  const press = e => { try { e && e.click(); } catch (x) {} };
  function place(s, t, text) {   /* 字放在點的上面或下面，靠邊自己移進來；太大的點就放在裡面空的那側 */
    const b = s.btn, w = s.say; b.setAttribute('aria-label', text); b.style.cssText = `left:${t.x - t.R}px;top:${t.y - t.R}px;width:${t.R * 2}px;height:${t.R * 2}px;--z:${(1 + 26 / t.R).toFixed(3)}`;
    if (w.dataset.t !== text) { w.dataset.t = text; w.innerHTML = [...text].map((c, i) => `<i style="--i:${i}">${c}</i>`).join(''); } const W2 = w.offsetWidth / 2, up = t.y > innerHeight / 2; w.style.left = clamp(t.x, W2 + 18, innerWidth - W2 - 18) + 'px'; w.style.top = (up ? t.y - t.R - 40 : t.y + t.R + 40) + 'px';
  }
  async function step(s, [f, text, act], last) {
    const t = await find(s, f); if (!alive(s) || !t) return; s.t = t; s.f = f; s.text = text; s.hit = null; const wait = new Promise(ok => s.tap = ok); place(s, t, text); s.said.push(text); s.box.classList.add('go'); void s.say.offsetWidth; s.say.classList.add('on');
    gather(s, t).then(() => { if (alive(s) && !s.hit) { s.box.classList.add('idle'); s.fix = setTimeout(() => refit(s), 260); } }); s.btn.focus({ preventScroll: true });
    await wait; clearTimeout(s.fix); if (!alive(s)) return; s.box.classList.remove('go', 'idle'); s.say.classList.remove('on'); bump(s.t.e); if (act) act(); s.n++; if (last && SHELL && !D.body.classList.contains('L')) press(seg('L')); await spread(s);
  }
  /* 版面動了（轉向、改視窗大小、鍵晚一點才定位）就跟過去 */
  function refit(s) { if (!alive(s) || !s.f || !s.box.classList.contains('go')) return; const t = at(s.f()); if (!t) return; const o = s.t; if (Math.hypot(o.x - t.x, o.y - t.y) < 1 && Math.abs(o.R - t.R) < 1) return; s.t = t; place(s, t, s.text); hole(s, t.x, t.y, t.R, 0); }

  /* ---------- 路線 ---------- */
  const seg = m => D.querySelector('#seg button[data-m=' + m + ']'), mic = () => q('T', '#vbtn'), kbd = () => q('T', '#mxKb') || q('T', '#v15kb'), plus = () => q('T', '#inkBar button[data-t=add]') || q('T', '#v15plus') || byText('T', 'button[aria-label^="加"]', '');
  const tablet = () => [
    [mic, '用說的問'], [kbd, '打字'], [plus, '拍題目'],
    [() => seen($('bSplit')), '邊聽邊寫', () => press($('bSplit'))],
    [() => q('N', '#nqAI'), '問這一頁'],
    [() => seen($('bFolder')), '檔案', () => press($('bFolder'))],
    [() => q('N', '.lnStart [data-e=ho]') || q('N', '#nfHo'), '出一份講義'],
    [() => q('N', '.lnStart [data-e=sync]') || byText('N', '#nfFolders button', '備份'), '自動備份']];
  const phone = () => [[mic, '用說的問'], [() => q('T', '#v15kb button:not(#vbtn)') || plus(), '打字、拍題目'], [() => q('T', '#nttBtn'), '排到考試那天'], [() => q('T', '#lnMo'), '重點、外觀、設定']];

  /* ---------- 開始、結束 ---------- */
  const CSS = `#ntG{position:fixed;inset:0;z-index:70;touch-action:none;user-select:none;-webkit-user-select:none;--fg:#1d1a15;--veil:rgba(250,248,243,.5)}#ntG.dk{--fg:#fff;--veil:rgba(12,11,10,.46)}
  #ntG .v{position:absolute;inset:0;background:var(--veil);-webkit-backdrop-filter:blur(12px)!important;backdrop-filter:blur(12px)!important;transition:opacity .18s,background .22s,backdrop-filter .22s,-webkit-backdrop-filter .22s}#ntG .v.off{opacity:0}#ntG:not(.idle) .v.lite{-webkit-backdrop-filter:blur(0px)!important;backdrop-filter:blur(0px)!important;--veil:rgba(250,248,243,.8)}#ntG.dk:not(.idle) .v.lite{--veil:rgba(12,11,10,.78)}
  #ntG .b{position:absolute;display:none;padding:0;border:0;border-radius:50%;background:none;outline:0;cursor:pointer;-webkit-tap-highlight-color:transparent}#ntG.go .b{display:block}
  #ntG .b::before,#ntG .b::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid var(--ac);opacity:0}#ntG.idle .b::before{animation:ntGr 2.4s cubic-bezier(.2,.6,.4,1) infinite}#ntG.idle .b::after{animation:ntGr 2.4s cubic-bezier(.2,.6,.4,1) .5s infinite}#ntG.no .b::before,#ntG.no .b::after{animation-duration:.7s}
  @keyframes ntGr{0%{transform:scale(1);opacity:.9}70%,100%{transform:scale(var(--z,1.7));opacity:0}}
  #ntG .t{position:absolute;translate:-50% -50%;white-space:nowrap;pointer-events:none;color:var(--fg);font:650 26px/1.2 "Noto Sans TC","PingFang TC",system-ui,sans-serif;letter-spacing:.03em}#ntG .t i{display:inline-block;font-style:normal;opacity:0;transform:translateY(12px);transition:opacity .12s,transform .16s}#ntG .t.on i{opacity:1;transform:none;transition:opacity .2s calc(var(--i)*26ms + 180ms),transform .46s cubic-bezier(.2,1.5,.4,1) calc(var(--i)*26ms + 180ms)}
  #ntG .k{position:absolute;left:18px;bottom:calc(14px + env(safe-area-inset-bottom));min-width:64px;height:44px;border:0;background:none;color:var(--fg);opacity:.62;font:500 15px/1 "Noto Sans TC","PingFang TC",system-ui,sans-serif;cursor:pointer}
  @media(prefers-reduced-motion:reduce){#ntG.idle .b::before{animation:none;opacity:.9}#ntG .b::after{display:none}#ntG .t i{transform:none!important}}`;
  const wins = () => [...new Set([window, W('T'), W('N')])].filter(Boolean), hush = v => { for (const w of wins()) try { w.document.documentElement.classList.toggle('ntFlowing', v); } catch (e) {} };
  async function stop() { const s = S; if (!s || s.end) return; s.end = 1; s.box.classList.remove('go', 'idle'); s.say.classList.remove('on'); s.hit = 1; s.tap && s.tap(); if (SHELL && !D.body.classList.contains('L')) press(seg('L')); await spread(s); fin(s); }
  function fin(s) {
    if (S !== s) return; S = null; clearTimeout(s.fix); s.box.remove(); if (gl) { const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } if (cv) cv.remove(); cv = gl = null; hush(false); if (!s.end) { ls('nt_told', '1'); for (const w of wins()) try { w.document.documentElement.classList.add('ntSeen'); } catch (e) {} } removeEventListener('resize', s.rs); removeEventListener('keydown', s.key, true); ls(KEY, '1'); s.done({ n: s.n, say: s.said, cut: !!s.end });
  }
  function run() {
    if (S) return Promise.resolve(null); ls('nq:onboard1', '1');   /* 筆記頁原本那張「1 / 2 下一個」的說明卡不用再跳 */
    if (!$('ntWaterCss')) { const c = D.createElement('style'); c.id = 'ntWaterCss'; c.textContent = CSS; D.head.append(c); } for (const w of wins()) try { if (!w.document.getElementById('ntWaterHush')) { const c = w.document.createElement('style'); c.id = 'ntWaterHush'; c.textContent = 'html.ntFlowing :is(#lnTip,#lnTell,#nqOnb){opacity:0!important;pointer-events:none!important}html.ntSeen #lnTip{display:none!important}'; w.document.head.append(c); } } catch (e) {}
    return new Promise(done => {
      const box = D.createElement('div'), s = S = { box, n: 0, slow: 0, said: [], c: tint(), done }; box.id = 'ntG'; box.className = s.c.dk ? 'dk' : ''; box.style.setProperty('--ac', 'rgb(' + s.c.B.map(v => Math.round(v * 255)) + ')'); box.innerHTML = '<div class="v"></div><div class="t" aria-hidden="true"></div><button class="b" type="button"></button><button class="k" type="button">跳過</button>';
      [s.veil, s.say, s.btn, s.skip] = box.children; const hit = () => { if (!alive(s) || s.hit || !box.classList.contains('go')) return; s.hit = 1; s.tap(); };
      /* 手指按下去就擴散，不等放開；鍵盤 Enter 走 click */
      box.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target === s.skip) return; if (e.target !== s.btn) e.preventDefault(); const t = s.t; if (t && Math.hypot(e.clientX - t.x, e.clientY - t.y) < t.R + 14) return hit(); box.classList.add('no'); clearTimeout(s.no); s.no = setTimeout(() => box.classList.remove('no'), 720); t && bump(t.e); });
      s.btn.onclick = e => { if (!e.detail) hit(); }; s.skip.onclick = () => stop(); s.key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); } }; addEventListener('keydown', s.key, true);
      s.rs = () => { size(); clearTimeout(s.fix); s.fix = setTimeout(() => refit(s), 60); setTimeout(() => refit(s), 500); }; addEventListener('resize', s.rs);
      setup(); D.body.append(box); hole(s, innerWidth / 2, innerHeight / 2, far(innerWidth / 2, innerHeight / 2) + 200, 0); hush(true);
      (async () => { if (SHELL && !D.body.classList.contains('L')) { press(seg('L')); await nap(500); } const R = SHELL ? tablet() : phone(); for (const p of R) { if (!alive(s)) return; await step(s, p, p === R[R.length - 1]); } if (alive(s)) { if (SHELL && !D.body.classList.contains('L')) press(seg('L')); const m = mic(); m && bump(m.e); fin(s); } })().catch(e => { console.warn('[引導]', e); fin(s); });
    });
  }
  window.__ntWater = { run, stop, on: () => !!S, at: () => S && S.t && S.box.classList.contains('idle') ? { x: S.t.x, y: S.t.y, r: S.t.R, text: S.text } : null };

  /* ---------- 第一次打開：登入完、首頁排好、沒在上課才流 ---------- */
  const fresh = () => { if (ls(KEY) || ls('nt_told')) return false; try { return !W('T').__ntLine.items(4).some(t => t.note !== '試試看'); } catch (e) { return true; } };
  let calm = 0, tries = 0; const look = () => {
    if (ls(KEY) || S || ++tries > 1200) return; let ok = false; try { const w = W('T'), d = w.document, g = d.getElementById('ntGate'), b = d.body.classList, v = d.getElementById('vbtn'); ok = D.visibilityState === 'visible' && w.__ntLine && b.contains('u2home') && !b.contains('live') && !b.contains('quiet') && !(g && w.getComputedStyle(g).display !== 'none') && v && v.offsetWidth > 0 && !d.documentElement.classList.contains('ntBoot') && (!SHELL || (D.body.classList.contains('L') && !D.body.classList.contains('S') && $('cover').classList.contains('off') && W('N').__v5BarSize && q('N', 'nav button[aria-label="筆"]'))); } catch (e) {}
    calm = ok ? calm + 1 : 0; if (calm >= 4) { if (fresh()) run(); return; } setTimeout(look, 250); };
  setTimeout(look, 900);
})();
