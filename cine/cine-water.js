/* 水面進場：學生說完話後，首頁中間的字像落進水裡——水波從中間散開、反光閃動、字被波紋打散消失，
   畫面變透明，底下的 3D 世界浮上來。用一張小小的 WebGL 平面（只跑約 2 秒，跑完就整個拆掉，不佔顯卡）。 */
export function waterIntro(host, { text = '今天想搞懂什麼？', bg = '#111214', ink = '#ffffff', dur = 2.2, font = '700 64px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', onReveal, onCovered, timeline, ty = 0.433 } = {}) {
  return new Promise((done) => {
    const W = host.clientWidth || innerWidth, H = host.clientHeight || innerHeight, dpr = Math.min(1.5, devicePixelRatio || 1);
    // 1) 把首頁畫面（底色＋中間的字）畫成貼圖
    const src = document.createElement('canvas'); src.width = Math.round(W * dpr); src.height = Math.round(H * dpr);
    const g = src.getContext('2d'); g.scale(dpr, dpr); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const fs = Math.max(26, Math.min(W * 0.034, 46)); g.font = font.replace(/\d+px/, Math.round(fs) + 'px'); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * ty);
    const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
    Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: 5 });
    host.appendChild(cv);
    const gl = cv.getContext('webgl', { premultipliedAlpha: false, alpha: true });
    if (!gl) { cv.remove(); onReveal && onReveal(); return done(); }
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s.replace('TY', ty.toFixed(3))); gl.compileShader(x); return x; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 uv; void main(){ uv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision mediump float; varying vec2 uv; uniform sampler2D tex; uniform float t, asp, pre, tin; uniform vec3 bgc;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 c = vec2(0.5, 1.0 - TY); vec2 d = uv - c; d.x *= asp; float r = length(d);
        // 從字的位置往外擴散的幾圈水波（越外越弱），加上細碎的水面起伏
        float front = t * 0.75; float wave = 0.0;
        for (int k = 0; k < 3; k++) { float rk = front - float(k) * 0.11; float e = exp(-pow((r - rk) * 18.0, 2.0)); wave += e * sin((r - rk) * 90.0) * (1.0 - float(k) * 0.28); }
        float fine = (n(uv * 22.0 + t * 1.3) - 0.5) * smoothstep(0.0, 0.4, t);
        vec2 off = normalize(d + 1e-5) * (wave * 0.012 + fine * 0.004); off.x /= asp;
        vec4 col = texture2D(tex, uv + off);
        // 字被水波打散：雜訊門檻隨時間升高，波峰經過的地方先散
        float dis = n(uv * vec2(60.0 * asp, 60.0)) * 0.7 + n(uv * 9.0) * 0.3;
        float gone = smoothstep(dis - 0.15, dis + 0.15, t * 0.95 - r * 0.6 + abs(wave) * 0.4);
        gone = max(gone, 1.0 - tin);
        col.rgb = mix(col.rgb, bgc, gone);
        // 水面反光：波峰的亮紋與緩慢流動的光斑
        float spec = pow(max(0.0, wave), 2.0) * 0.55 + pow(n(uv * 6.0 + vec2(t * 0.4, -t * 0.25)), 6.0) * 0.35 * smoothstep(0.0, 0.5, t);
        col.rgb += vec3(spec);
        // 最後整片水面變透明，底下的 3D 世界浮上來（從中間開始）
        float a = (1.0 - smoothstep(0.0, 0.55, t - 0.75 - r * 0.45)) * smoothstep(0.0, 0.35, pre * 1.6 - (0.8 - r) * 0.6);
        gl_FragColor = vec4(col.rgb, a * col.a);
      }`));
    gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const U = (n) => gl.getUniformLocation(pr, n); const bc = hex(bg);
    gl.uniform3f(U('bgc'), bc[0], bc[1], bc[2]); gl.uniform1f(U('pre'), 1); gl.uniform1f(U('tin'), 1); gl.uniform1f(U('asp'), W / H); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    let t0 = null, revealed = false;
    const draw = (t, pre = 1, tin = 1) => { gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(U('t'), t); gl.uniform1f(U('pre'), pre); gl.uniform1f(U('tin'), tin); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    let covered = false;
    const step = (ms) => { if (t0 == null) t0 = ms; const sec = (ms - t0) / 1000; const f = timeline ? timeline(sec) : { t: sec * (2.2 / dur), pre: 1, tin: 1 }; const t = f.t;
      if (!covered && f.pre >= 1) { covered = true; onCovered && onCovered(); }
      if (!revealed && t > 0.6) { revealed = true; onReveal && onReveal(); }
      draw(t, f.pre, f.tin); if (t < 2.25) requestAnimationFrame(step); else { const ext = gl.getExtension('WEBGL_lose_context'); ext && ext.loseContext(); cv.remove(); done(); } };
    // 測試用：外面可以手動推進時間
    cv._draw = (t, pre, tin) => { if (!revealed && t > 0.6) { revealed = true; onReveal && onReveal(); } draw(t, pre, tin); };
    if (host.dataset.manualWater) { host._water = cv; done(); } else requestAnimationFrame(step);
  });
}
function hex(c) { const m = /^#?([0-9a-f]{6})$/i.exec(c) || [0, '111214']; const v = parseInt(m[1], 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; }

/* 換大主題：從 3D 世界浮出水面（水面從邊緣升起蓋住畫面）、新主題的字在水面上浮現，停一下再潛回去。
   onCovered：水面完全蓋住時呼叫（這時才換場景，學生看不到跳動）。 */
export function waterTopic(host, { text, bg, ink, onCovered, onReveal } = {}) {
  const up = 0.8, show = 0.5, hold = 0.7, dive = 1.7;
  return waterIntro(host, { text, bg, ink, onCovered, onReveal, ty: 0.45, timeline: (s) => {
    if (s < up) return { t: 0, pre: s / up, tin: 0 };
    if (s < up + show + hold) return { t: 0, pre: 1, tin: Math.min(1, (s - up) / show) };
    return { t: (s - up - show - hold) * (2.25 / dive), pre: 1, tin: 1 };
  } });
}
