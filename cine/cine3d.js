/* Cine3D — 寫實 3D 電影感說明動畫引擎（測試版）
   分工：模型只寫「場景描述」（物件、座標、鏡頭、動作、對應旁白），引擎負責：
   - 質感：PBR 材質、硬光陰影、環境反射、景深（模型不用寫）
   - 數學：受力箭頭方向與大小、斜面上的位置、運動（依物理算）＋自動檢查
   - 底線：鏡頭不翻滾、平滑、不穿模（鏡頭進到物體裡就把物體淡掉）、自動取景不被裁切、下方 18% 留給字幕
   - 版面：引線標註、單一式子、大數字、字幕關鍵字變色
   鏡頭與轉場不做成固定模組：模型直接給位置、目標、路徑點、焦點、視角、時間，自由設計。
   用法：const c = new Cine(div); c.load(spec); c.load(更多, {patch:true}) 只傳變化。 */
import * as T from './vendor/three-cine.min.js';
import { compileExpr } from './cine-expr.js';
import { loadPhysics, physicsReady, PhysicsRun } from './cine-physics.js';
import { makeMaterial, roundedBox, bevelCylinder, wedge, buildSet, SETS } from './cine-assets.js';
import { buildBoard, drawMath, logicCheck, drawCheck, itemKs, boardClash } from './cine-board.js';
import { find3D, find3DList } from './cine-lib.js';
import { KIT } from './cine-kit.js';
import { PARTS, pinOf, checkCircuit, solveCircuit, timeConstants } from './cine-circuit.js';

const G = 9.8, DEG = Math.PI / 180;
/* 同一個模型檔只下載解析一次（說明書先載過，場景再用時就是立刻出現） */
const GLTF_CACHE = new Map();
function loadGLTF(url) {
  if (GLTF_CACHE.has(url)) return GLTF_CACHE.get(url);
  let L = new T.GLTFLoader();
  // Poly Haven 的 gltf 寫 textures/xxx.jpg，但貼圖實際放在 Models/jpg/1k/<id>/ 底下
  const phm = /dl\.polyhaven\.org\/file\/ph-assets\/Models\/gltf\/(\w+)\/([^/]+)\//.exec(url || '');
  if (phm) { const M = new T.LoadingManager(); M.setURLModifier(u => { const m = /\/textures\/([^/?#]+)$/.exec(u); return m ? `https://dl.polyhaven.org/file/ph-assets/Models/jpg/${phm[1]}/${phm[2]}/${m[1]}` : u; }); L = new T.GLTFLoader(M); }
  if (T.MeshoptDecoder) L.setMeshoptDecoder(T.MeshoptDecoder);
  const p = new Promise((res, rej) => L.load(url, (gl) => res(gl.scene), undefined, rej)); GLTF_CACHE.set(url, p); p.catch(() => GLTF_CACHE.delete(url)); return p;
}
function cloneScene(src) { const m = src.clone(true); m.traverse(x => { if (x.isMesh) x.material = Array.isArray(x.material) ? x.material.map(q => q.clone()) : x.material.clone(); }); return m; }
/* 內建物件：照 KIT 建好，把說明書上的接點（a）變成看不見的小節點，跟著縮放旋轉走 */
const DIRS = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], right: [1, 0, 0], left: [-1, 0, 0], up: [0, 1, 0], down: [0, -1, 0], front: [0, 0, 1], back: [0, 0, -1] };
function dirVec(a) { if (Array.isArray(a) && a.length === 3) { const v = new T.Vector3(+a[0] || 0, +a[1] || 0, +a[2] || 0); return v.lengthSq() ? v.normalize() : null; } const d = DIRS[String(a).trim().toLowerCase()]; return d ? new T.Vector3(...d) : null; }
function buildKit(K, mat, s) { const g = K.b(T, mat, s || {}); if (K.a) for (const [n, p] of Object.entries(K.a)) { const a = new T.Object3D(); a.name = 'a:' + n; a.position.set(p[0], p[1], p[2]); g.add(a); } return g; }
const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",system-ui,sans-serif';
const MATHFONT = '"Times New Roman","Noto Serif TC",serif';
const EASE = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  inout: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  smooth: t => t * t * (3 - 2 * t),
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V = (a) => Array.isArray(a) ? new T.Vector3(+a[0] || 0, +a[1] || 0, +a[2] || 0) : null;
const isNum = v => typeof v === 'number' && isFinite(v);
const ACTION_WORDS = new Set(['flow', 'move', 'show', 'hide', 'tint', 'spot', 'play', 'swing', 'orbit', 'spin', 'oscillate', 'label', 'step', 'morph', 'grow', 'turn', 'set']);
const VIS_ACT = new Set(['show', 'step', 'tint', 'label', 'move', 'flow', 'grow', 'set', 'morph', 'eq', 'num', 'turn', 'scale', 'spin', 'orbit', 'play', 'oscillate', 'swing', 'title', 'tag', 'hl']);   // 畫面看得到的變化（spot、untint、dim 只是聚焦，不算新內容）
const SOLID = new Set(['asset', 'box', 'ball', 'cyl', 'cone', 'ramp', 'lathe', 'extrude', 'glb', 'code', 'plank', 'torus', 'board']);

/* 安全的數學式（只允許 Math 函式與 x y z t） */
const MATHNAMES = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'sqrt', 'abs', 'exp', 'log', 'pow', 'PI', 'E', 'min', 'max', 'floor', 'ceil', 'round', 'hypot', 'log10', 'log2', 'cbrt', 'sinh', 'cosh', 'tanh', 'sign'];
function mathFn(expr, args) { return compileExpr(expr, args); }

/* 寬鬆 JSON：串流到一半也能解析（補上沒關的括號與引號） */
/* 模型偶爾寫出 JS 物件寫法（key 沒加引號 x:25、結尾多一個逗號）：字串外面自動補正，不要整段作廢 */
function fixJSON(s) {
  let out = '', inStr = false, esc = false, prev = '';
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (inStr) { out += c; if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; out += c; prev = c; continue; }
    if ((prev === '{' || prev === ',') && /[A-Za-z_$]/.test(c)) { let j = i; while (j < s.length && /[\w$]/.test(s[j])) j++; let k = j; while (k < s.length && /\s/.test(s[k])) k++;
      if (s[k] === ':') { out += '"' + s.slice(i, j) + '"'; i = j - 1; prev = '"'; continue; }
      /* 只漏了前面的引號（k":2）：補上，跳過多出來的那個引號。不補的話從這裡開始整段字串錯位，後面所有段落都讀不到 */
      if (s[j] === '"') { let m = j + 1; while (m < s.length && /\s/.test(s[m])) m++; if (s[m] === ':') { out += '"' + s.slice(i, j) + '"'; i = j; prev = '"'; continue; } } }
    /* 值忘了加引號（"side":right）：不是 true／false／null 的英文字就補上引號，否則整段讀不下去、後面的段落全部不見 */
    if ((prev === ':' || prev === '[') && /[A-Za-z_]/.test(c)) { let j = i; while (j < s.length && /[\w$]/.test(s[j])) j++; const w = s.slice(i, j); let k = j; while (k < s.length && /\s/.test(s[k])) k++;
      if (!/^(true|false|null)$/.test(w) && /[,}\]]/.test(s[k] || '')) { out += '"' + w + '"'; i = j - 1; prev = '"'; continue; } }
    if ((c === '}' || c === ']') && /,\s*$/.test(out)) out = out.replace(/,\s*$/, '');
    out += c; if (!/\s/.test(c)) prev = c; }
  return out;
}
/* 模型多關了一層（objs 只寫完第一個就把整個物件關掉，後面「,{下一個物件}…,"beats":[…]}」全被丟掉、畫面全空）：
   最外層提早關掉、後面還接著「,」時，把「最後關掉的那一層」到「最外層結尾」之間多出來的關括號（連同夾在中間的雜項）拿掉，讓後面的內容接回去 */
function reopenJSON(s) {
  for (let round = 0; round < 3; round++) {
    let inStr = false, esc = false, depth = 0, top = -1; const closes = [];
    for (let i = 0; i < s.length; i++) { const c = s[i];
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true; else if (c === '{' || c === '[') depth++; else if (c === '}' || c === ']') { depth--; closes.push([i, c, depth]); if (depth === 0) { top = i; break; } } }
    if (top < 0) return null; let rest = s.slice(top + 1);
    /* 最外層關掉後還多一個關括號才接「,"beats":…」（…}]}]}],"beats"）：最外層那個 } 和多出來的關括號都拿掉，回到最外層裡面接著讀 */
    const xs = rest.match(/^\s*[\]}][\s\]}]*(?=\s*,\s*"[^"]*"\s*:)/); if (xs) { s = s.slice(0, top) + rest.slice(xs[0].length); try { return JSON.parse(fixJSON(s)); } catch (e) { continue; } }
    if (!/^\s*,/.test(rest)) return null;
    const arr = !/^\s*,\s*"[^"]*"\s*:/.test(rest), want = arr ? ']' : '}';
    const C = closes.filter(([i, c, d]) => d === 1 && c === want && i < top).pop(); if (!C) return null;
    s = s.slice(0, C[0]) + rest;
    try { return JSON.parse(fixJSON(s)); } catch (e) { /* 再試一層 */ } }
  return null;
}
/* 模型寫完一份又說「格式不對，我重新給完整的版本」再寫第二份：用最後一份重寫的。
   只認最外層關掉之後、另起一個以場景欄位（topic／scene／plan／beats）開頭的新物件，不碰「最外層提早關掉後接逗號」那種（reopenJSON 處理） */
function lastRewrite(s) {
  let inStr = false, esc = false, depth = 0, top = -1;
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '{' || c === '[') depth++; else if (c === '}' || c === ']') { depth--; if (depth === 0) { top = i; break; } } }
  if (top < 0) return s; const rest = s.slice(top + 1); if (/^\s*,/.test(rest)) return s;
  const re = /\{\s*"(topic|scene|plan|beats)"\s*:/g; let m, last = -1; while ((m = re.exec(rest))) last = m.index;
  return last < 0 ? s : lastRewrite(rest.slice(last));
}
export function partialJSON(s) {
  s = String(s || ''); const a = s.indexOf('{'); if (a < 0) return null; s = lastRewrite(s.slice(a));
  try { return JSON.parse(s); } catch (e) { s = fixJSON(s); try { return JSON.parse(s); } catch (e2) { const r = reopenJSON(s); if (r) return r; } }
  const st = []; let inStr = false, esc = false, lastSafe = -1;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '{' || c === '[') st.push(c); else if (c === '}' || c === ']') { st.pop(); lastSafe = i; } else if (c === ',') lastSafe = i - 1;
  }
  for (let cut = s.length; cut > 0; cut = Math.min(cut - 1, lastSafe + 1)) {
    let t = s.slice(0, cut).replace(/[,:\s]+$/, ''); if (/"[^"]*$/.test(t) && (t.match(/"/g) || []).length % 2) t += '"';
    const stack = []; let q = false, e2 = false;
    for (const c of t) { if (q) { if (e2) e2 = false; else if (c === '\\') e2 = true; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === '{' || c === '[') stack.push(c); else if (c === '}' || c === ']') stack.pop(); }
    t = t.replace(/,\s*$/, '').replace(/"\s*:\s*$/, '":null').replace(/[{,]\s*"[^"]*"$/, m => m[0] === '{' ? '{' : '');
    const close = stack.reverse().map(c => c === '{' ? '}' : ']').join('');
    try { return JSON.parse(t + close); } catch (e) { if (cut <= 1) break; }
    if (lastSafe < 0) break; lastSafe = Math.max(-1, s.lastIndexOf(',', lastSafe - 1) - 1);
  }
  return null;
}

export class Cine {
  constructor(host, opts = {}) {
    this.host = host; this.opts = opts;
    this.accent = '#e8a33d';
    this.issues = []; this.log = opts.log || (() => {});
    this.objs = new Map(); this.zones = new Map(); this._nextSlot = 0; this.zone = null; this.camZone = null; this.envDim = 1; this.beats = []; this.bi = -1; this.beatEnd = 0; this.final = false;
    this.tweens = []; this.sims = []; this.overlay = { labels: [], eq: null, num: null, title: null, sub: null };
    this.time = 0; this.quality = opts.quality || 'high'; this.layout = 'center';
    this.onBeat = opts.onBeat || null; this.gate = opts.gate || null; this.onEnd = opts.onEnd || null; this.onBeatDone = opts.onBeatDone || null;
    this._initGL(); this._initPost(); this._initOverlay();
    this.setSet(opts.set || 'desk');
    this.cam = { pos: new T.Vector3(0.9, 0.55, 1.3), look: new T.Vector3(0, 0.1, 0), fov: 35, focus: 1.5, dof: 0.5, ox: 0, oy: 0, drift: { yaw: 1.0, dolly: 0.004, rise: 0 }, moving: false };
    this._resize(); new ResizeObserver(() => this._resize()).observe(host);
    this._last = performance.now(); this._perf = []; this.running = true;
    if (opts.manual) return;
    const loop = this._loop = () => { if (!this.running) return; this._frame(); this._raf = requestAnimationFrame(loop); };
    this._raf = requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', () => { this._last = performance.now(); });
  }

  /* ---------------- 繪圖底層 ---------------- */
  _initGL() {
    const cv = this.canvas = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    if (getComputedStyle(this.host).position === 'static') this.host.style.position = 'relative';
    this.host.appendChild(cv);
    const r = this.renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.AgXToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(35, 1, 0.02, 400);
    const pm = new T.PMREMGenerator(r);
    this.envTex = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; pm.dispose();
    this.scene.environment = this.envTex;
    this.sun = new T.DirectionalLight('#fff1de', 3.2); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.01; this.sun.shadow.radius = 1.5;
    this.scene.add(this.sun, this.sun.target);
    this.fill = new T.HemisphereLight('#dfe8ff', '#3a2f28', 0.35); this.scene.add(this.fill);
    this.world = new T.Group(); this.scene.add(this.world);
  }
  _initPost() {
    /* 景深（省記憶體版）：清楚的畫面直接畫到螢幕（硬體抗鋸齒），另外只畫一張 1/4 解析度的小圖（含深度），
       小圖模糊兩次後，依每點離焦點的距離當透明度疊回去。只多 1/16 像素的工作量，不需要全解析度的暫存貼圖。 */
    const mk = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
    this.rtSmall = mk(); this.rtSmall.depthTexture = new T.DepthTexture(4, 4); this.rtSmall.depthTexture.type = T.UnsignedIntType;
    this.rtA = mk(); this.rtB = mk();
    this.postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.postScene = new T.Scene(); this.postScene.add(quad); this.quad = quad;
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }';
    /* 模糊時每個取樣點依自己的模糊程度加權：清楚的主體不會暈到背景上（不會有光暈邊） */
    this.matBlur = new T.ShaderMaterial({ uniforms: { tex: { value: null }, depth: { value: null }, dir: { value: new T.Vector2() }, focus: { value: 1.5 }, range: { value: 0.6 }, near: { value: 0.02 }, far: { value: 400 } }, vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: `#include <packing>
        uniform sampler2D tex, depth; uniform vec2 dir; uniform float focus, range, near, far; varying vec2 vUv;
        float coc(vec2 uv){ float z = -perspectiveDepthToViewZ(texture2D(depth, uv).x, near, far); return clamp(abs(z - focus) / (focus * range), 0., 1.); }
        void main(){ vec3 acc = vec3(0.); float wsum = 0.;
          for (int i = -3; i <= 3; i++) { vec2 uv = vUv + dir * float(i) * 1.5; float w = (i == 0 ? 1.0 : coc(uv)) * exp(-float(i*i) / 8.0); acc += texture2D(tex, uv).rgb * w; wsum += w; }
          gl_FragColor = vec4(acc / max(wsum, 1e-4), 1.); }` });
    /* 輝光（省資源版）：也在 1/4 小圖上做：取出亮部 → 模糊兩次 → 疊加回畫面 */
    this.matBright = new T.ShaderMaterial({ uniforms: { tex: { value: null }, th: { value: 1.0 } }, vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: 'uniform sampler2D tex; uniform float th; varying vec2 vUv; void main(){ vec3 c = texture2D(tex,vUv).rgb; float l = max(max(c.r,c.g),c.b); gl_FragColor = vec4(c * smoothstep(th, th*1.6, l), 1.); }' });
    this.matGauss = new T.ShaderMaterial({ uniforms: { tex: { value: null }, dir: { value: new T.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: 'uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv; void main(){ vec3 c = texture2D(tex,vUv).rgb*0.2; for(int i=1;i<=5;i++){ float w = exp(-float(i*i)/9.0)*0.2; c += (texture2D(tex,vUv+dir*float(i)*1.6).rgb+texture2D(tex,vUv-dir*float(i)*1.6).rgb)*w; } gl_FragColor = vec4(c,1.); }' });
    this.matAdd = new T.ShaderMaterial({ uniforms: { tex: { value: null }, k: { value: 0.8 } }, vertexShader: vs, depthTest: false, depthWrite: false, transparent: true, blending: T.AdditiveBlending,
      fragmentShader: 'uniform sampler2D tex; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex,vUv).rgb * k, 1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
    this.matComp = new T.ShaderMaterial({
      uniforms: { blur: { value: null }, depth: { value: null }, focus: { value: 1.5 }, range: { value: 0.35 }, near: { value: 0.02 }, far: { value: 400 }, strength: { value: 0.6 } },
      vertexShader: vs, depthTest: false, depthWrite: false, transparent: true,
      fragmentShader: `#include <packing>
        uniform sampler2D blur, depth; uniform float focus, range, near, far, strength; varying vec2 vUv;
        void main(){
          float d = texture2D(depth, vUv).x;
          float z = -perspectiveDepthToViewZ(d, near, far);
          float coc = smoothstep(0.0, 1.0, clamp(abs(z - focus) / (focus * range), 0., 1.)) * strength;
          gl_FragColor = vec4(texture2D(blur, vUv).rgb, coc);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
  }
  _initOverlay() {
    const o = this.ov = document.createElement('canvas');
    o.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    this.host.appendChild(o); this.ctx = o.getContext('2d');
  }
  _resize() {
    const w = Math.max(2, this.host.clientWidth), h = Math.max(2, this.host.clientHeight);
    const q = this.quality, dpr = Math.min(window.devicePixelRatio || 1, q === 'high' ? 1.5 : q === 'mid' ? 1.25 : 1);
    this.W = w; this.H = h; this.dpr = dpr;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    for (const rt of [this.rtSmall, this.rtA, this.rtB]) rt.setSize(Math.max(2, pw >> 2), Math.max(2, ph >> 2));
    const ow = Math.round(w * Math.min(window.devicePixelRatio || 1, 2)), oh = Math.round(h * Math.min(window.devicePixelRatio || 1, 2)); if (this.ov.width !== ow || this.ov.height !== oh) { this.ov.width = ow; this.ov.height = oh; }
    this.camera.aspect = w / h; this._applyCam();
  }
  setQuality(q) { this.quality = q; this.sun.shadow.mapSize.set(q === 'low' ? 512 : 1024, q === 'low' ? 512 : 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } this._resize(); }

  /* 安全區：避開圓角與外框（四周留邊）、下方 18% 字幕；版型決定主體放哪一塊 */
  /* 頁面下方的操作列（輸入框、麥克風）佔掉的高度：字幕與取景都避開它 */
  _ub() { return clamp((+this.uiBottom || 0) / Math.max(1, this.H || 1), 0, 0.3); }
  _ut() { return clamp((+this.uiTop || 0) / Math.max(1, this.H || 1), 0, 0.3); }
  /* 目前的版面。text 只在畫面上沒有正在取景的主體時成立（例如 do 裡才切成 text、鏡頭還停在看板上）：否則當置中，式子不蓋主體 */
  get layout() { const l = this._layout || 'center'; if (l !== 'text') return l; const f = this._fit; return f && Array.isArray(f.ids) && f.ids.some(id => { const o = this._get(id); return o && o.root && o.root.visible; }) ? 'center' : l; }
  set layout(v) { this._layout = v; }
  safeRect(layout = this.layout, raw = false) {
    const mx = 0.06, top = 0.07 + this._ut(), bot = 0.17 + this._ub();   // 字幕最多三行，中心在操作列上方 9%，頂端約 16.5%
    let r = { x0: mx, x1: 1 - mx, y0: top, y1: 1 - bot };
    if (!raw && layout === 'center' && this.overlay && this.overlay.eq) r.y0 += 0.13 + 0.07 * (this._eqLines(this.overlay.eq.text).length - 1);   // 上方有式子：主體往下讓出位置，不被式子蓋住
    if (!raw && layout === 'center' && this.overlay && this.overlay.num && !this._numBeside()) r.y0 += this.overlay.eq ? 0.12 : 0.13;   // 跳動的大數字也在上方：一樣讓位（跟一行式子並排時不用再讓）
    if (layout === 'left') r.x1 = 0.56; else if (layout === 'right') r.x0 = 0.44; else if (layout === 'top') r.y1 = top + (1 - bot - top) * 0.62;
    /* 上面的式子、大數字、按鈕列和下面的字幕、麥克風都要讓位時，矮的畫面（橫放平板、小視窗）只剩兩成高度給主體，
       取景距離就會暴增（2 公尺的座標軸退到 29 公尺外，什麼都看不到）。主體至少留四成五的高度：不夠就上下各往外撐，寧可讓字幕壓到一點邊 */
    const minH = layout === 'top' ? 0.3 : 0.45, hh = r.y1 - r.y0; if (!raw && hh < minH) { const g = (minH - hh) / 2; r.y0 = Math.max(0.03, r.y0 - g); r.y1 = Math.min(0.97, r.y1 + g); }
    return r; // 以畫面比例表示，y 向下
  }
  textRect(layout = this.layout) {
    const s = this.safeRect('center', true);
    if (layout === 'left') return { x0: 0.6, x1: s.x1, y0: s.y0, y1: s.y1 };
    if (layout === 'right') return { x0: s.x0, x1: 0.4, y0: s.y0, y1: s.y1 };   // 主體在右、字在左
    if (layout === 'top') { const a = this.safeRect('top'); return { x0: s.x0, x1: s.x1, y0: a.y1 + 0.01, y1: s.y1 }; }
    if (layout === 'text') return s;
    return { x0: s.x0, x1: s.x1, y0: s.y0, y1: s.y0 + 0.12 }; // 置中：式子放上方
  }

  /* ---------------- 佈景 ---------------- */
  setSet(name, opt) {
    if (!SETS.includes(name)) { this._issue('沒有「' + name + '」這個實景，改用 desk'); name = 'desk'; }
    opt = opt || (this.look && this.look.set === name ? this.look.setOpts : null) || {};
    const sig = name + JSON.stringify(opt);
    if (this.set && this.set.sig === sig) return;
    if (this.set) { this.scene.remove(this.set.group); }
    const s = this.set = buildSet(name, this.scene, opt); s.sig = sig;
    /* 鏡面地板只倒映「放在地上、桌上」的實物；看板和懸在半空的（太陽、星球、飄著的粒子）倒影會像多出一顆東西，不倒映 */
    s.group.traverse(x => { if (x.userData && x.userData.setPart === 'mirror' && x.onBeforeRender && !x._cineWrap) { const orig = x.onBeforeRender; x._cineWrap = true;
      x.onBeforeRender = (...a) => { const hid = []; const gy = this.set && this.set.ground != null ? this.set.ground : 0;
        for (const o of this.objs.values()) { if (!o.root.visible) continue; if (o.board) { o.root.visible = false; hid.push(o); continue; } if (o.support) continue;   // 看板（字、式子、圖表）也不倒映：左右顛倒的字在字幕旁邊像一堆亂碼，等於畫面多一份看不懂的內容
        const b = this._box(o); if (b.min.y - gy > Math.max(0.08, 0.25 * (b.max.y - b.min.y))) { o.root.visible = false; hid.push(o); } }
        try { orig.apply(x, a); } finally { for (const o of hid) o.root.visible = true; } }; } });
    if (this.zones) for (const Z of this.zones.values()) s.slot(Z.slot);
    this.scene.background = new T.Color(s.bg); this.scene.fog = s.fog;
    this.sun.color.set(s.sunColor); this.sun.intensity = s.sunI; this.scene.environmentIntensity = s.envI;
    const k = s.scale; this.sun.position.set(s.sun[0] * k * 0.6, s.sun[1] * k * 0.6, s.sun[2] * k * 0.6);
    const sc = this.sun.shadow.camera, e = s.extent * 1.3; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 0.1; sc.far = 40 * k; sc.updateProjectionMatrix();
  }

  /* 視覺風格（全部場景共用同一套光線、材質、配色；內容才自由變化）
     look = { set, setOpts, bg, exposure, envI, sunI, sunColor, bloom:{strength, threshold}, ink:'light'|'dark', line:'#箭頭與線色', accent, dof } */
  setLook(L) {
    this.look = Object.assign({}, L);
    if (L.accent) this.accent = L.accent;
    if (this.set) this.scene.remove(this.set.group); this.set = null; this.setSet(L.set || 'desk', L.setOpts || {});
    if (L.bg) { this.scene.background = new T.Color(L.bg); this.set.bg = L.bg; if (this.scene.fog) this.scene.fog.color.set(L.bg); }
    if (L.exposure) this.renderer.toneMappingExposure = L.exposure;
    this.renderer.toneMapping = L.tone === 'neutral' ? T.NeutralToneMapping : L.tone === 'aces' ? T.ACESFilmicToneMapping : T.AgXToneMapping;
    for (const m of [this.matComp, this.matAdd]) if (m) m.needsUpdate = true;
    if (L.envI != null) { this.scene.environmentIntensity = L.envI; this.set.envI = L.envI; }
    if (L.sunI != null) { this.sun.intensity = L.sunI; this.set.sunI = L.sunI; }
    if (L.sunColor) this.sun.color.set(L.sunColor);
    if (L.fill != null) this.fill.intensity = L.fill;
    this.inkMode = L.ink || null; if (L.dof != null) this.cam.dof = L.dof;
  }

  /* ---------------- 載入場景描述 ---------------- */
  /* spec = { set, accent, objs:[...], beats:[...] }；patch:true 時只合併變化（新物件、改過的物件、remove 清單、接在後面的段落）。
     partial:true 表示還在串流：最後一個物件／段落可能沒寫完，先不處理。 */
  load(spec, { patch = false, partial = false } = {}) {
    if (!spec || typeof spec !== 'object') return;
    if (!patch && !this._loadedOnce) { this._loadedOnce = true; }
    if (spec.set && !(this.look && this.look.lockSet)) this.setSet(spec.set);
    if (spec.accent && /^#[0-9a-f]{6}$/i.test(spec.accent)) this.accent = spec.accent;
    /* 場景地圖：每個 scene 放在空間裡不同位置（自動找空位），模型寫的座標都是該場景自己的座標 */
    const zn = String(spec.scene || (patch ? this._loadZone : null) || this._loadZone || 'A'); this._loadZone = zn; const Z = this._zoneOf(zn); if (spec.note) Z.note = String(spec.note);
    if (!this.zone) this.zone = zn;
    const objs = Array.isArray(spec.objs) ? spec.objs : [];
    const nObj = partial && !(Array.isArray(spec.beats) && spec.beats.length) ? objs.length - 1 : objs.length;
    for (let i = 0; i < nObj; i++) { const o = objs[i]; if (!o || o.id == null) continue; this.upsert(o, Z); }
    /* 修正回合的 remove 不可以拿掉後面還沒播的段落要用的東西（模型修正時看不到哪些物件還沒出場，常把預畫好的看板一起刪掉，後面的鏡頭、step 就找不到） */
    const later = patch ? JSON.stringify(this.beats.slice(Math.max(0, this.bi + 1)).map(b => ({ cam: b.cam, do: b.do, objs: b.objs }))) : '', keep = new Set(objs.map(o => o && String(o.id)));
    for (const id of (spec.remove || []).flatMap(x => this.groups && this.groups.has(String(x)) ? this.groups.get(String(x)) : [x])) { const o = this._get(id, zn); if (!o) continue;
      if (keep.has(String(id))) continue;   // 同一次又重新定義＝整個換掉：upsert 已經重建，不可以再拿掉（不然剛建好的新物件被淡出刪掉，畫面全空）
      if (patch && !keep.has(String(id)) && (later.includes('"' + id + '"') || later.includes('"' + id + '.'))) { this.log && this.log('修正想拿掉「' + id + '」，但後面的段落還要用，保留'); continue; }
      Z.specs.delete(o.id); this.remove(o.fk, 0.5); }
    const beats = Array.isArray(spec.beats) ? spec.beats : [];
    if (!physicsReady() && !this._physLoading && /"(play|slide|roll|fall|launch)"\s*:/.test(JSON.stringify(beats))) { this._physLoading = true; loadPhysics().catch(() => {}); }
    const nB = partial ? beats.length - 1 : beats.length;
    const base = this._beatBase || 0;
    /* 內容優先：每段先寫旁白，再寫這段需要的物件。物件先建好藏著（省得等），輪到那段才出場 */
    beats.forEach((b, i) => { if (!b || !Array.isArray(b.objs)) return; const last = partial && i === beats.length - 1; const n = last ? b.objs.length - 1 : b.objs.length;
      const started = this.bi >= base + i && this.beats[base + i] && this.beats[base + i]._t0 != null;
      for (let j = 0; j < n; j++) { const ob = b.objs[j]; if (ob && ob.id != null) this.upsert(ob, Z, !started); } });
    for (let i = 0; i < nB; i++) { if (!this.beats[base + i] && beats[i]) { this.beats[base + i] = beats[i]; beats[i]._zone = zn; } }
    if (!partial) { this._beatBase = this.beats.length; }
  }
  /* 新段落要接在目前段落之後：呼叫 nextSegment() 再 load(...,{patch:true}) */
  nextSegment() { this._beatBase = this.beats.length; }
  /* 學生插話：沒演完的段落不演了，目前這段立刻收尾（畫面留著），下一段馬上接 */
  cut() { if (this.bi >= 0) this.beats.length = this.bi + 1; this.beatEnd = Math.min(this.beatEnd, this.time); this._speechWait = null; this._beatBase = this.beats.length; this.final = false; this._ended = false; }
  markFinal(v = true) { this.final = v; }

  _zoneOf(name) {
    let Z = this.zones.get(name); if (Z) return Z;
    const slot = this._nextSlot++, gap = this.set.gap || 4;
    Z = { name, slot, origin: new T.Vector3(slot * gap, 0, 0), root: new T.Group(), specs: new Map(), loaded: true };
    Z.root.position.copy(Z.origin); Z.root.name = 'zone:' + name; this.world.add(Z.root); Z.root.updateWorldMatrix(true, false); this.set.slot(slot); this.zones.set(name, Z); return Z;
  }
  /* 找物件：先找目前場景，再找全部（也可以寫 '場景/id'） */
  /* 動作直接寫看板上項目的 id（tint:"D1"，沒寫「看板id.」）：場上沒有這個物件、而剛好有一塊看板上有這個項目，就當成「看板id.D1」 */
  _itemRef(id) {
    if (id.includes('.') || this._get(id)) return id; const hit = [];
    for (const o of this.objs.values()) if (o.board && (!o.zone || o.zone.name === this.zone) && o.board.items.some(it => it && it.id != null && String(it.id) === id)) hit.push(o);
    const vis = hit.filter(o => o.opacity > 0.05 && !o._hidden), pick = vis.length === 1 ? vis[0] : hit.length === 1 ? hit[0] : null; return pick ? pick.id + '.' + id : id;
  }
  _get(id, zone = this.zone) {
    if (id == null) return null; id = String(id);
    if (id.includes('/')) return this.objs.get(id) || null;
    const o = this.objs.get((zone || 'A') + '/' + id); if (o) return o;
    for (const x of this.objs.values()) if (x.id === id) return x;
    const dot = id.indexOf('.'); if (dot > 0) return this._get(id.slice(0, dot), zone);   // "電池.+" 這種部位寫法：先找到物件
    return null;
  }
  /* 部位：說明書上的接點（a:名字）、模型檔裡有名字的零件（例如 nucleus、screen、O1），或通用的 top/bottom/left/right/front/back/center */
  _partPoint(o, name) {
    if (!o || name == null) return null; name = String(name); let hit = null;
    if (o.board) { const B = o.board, j = B.items.findIndex(it => it && String(it.id) === name), f = j >= 0 && B.fit ? B.fit[j] : null;   // 看板上的項目：「看板id.項目id」指到那個符號、字的位置
      let c0 = null; const it = j >= 0 ? B.items[j] : null;
      if (f && f.b) c0 = [(f.b[0] + f.b[2]) / 2, (f.b[1] + f.b[3]) / 2]; else if (f && isNum(f.x) && isNum(f.y)) c0 = [f.x, f.y];
      else if (it) { const ox = +it.x || 0, oy = +it.y || 0, sc = +it.sc || 1;   // 圓、點、svg、折線這些直接照項目自己的座標
        if (typeof it.d === 'string') { const n = (it.d.match(/-?\d*\.?\d+/g) || []).map(Number); const xs = n.filter((_, k) => k % 2 === 0), ys = n.filter((_, k) => k % 2 === 1); if (xs.length && ys.length) c0 = [ox + sc * (Math.min(...xs) + Math.max(...xs)) / 2, oy + sc * (Math.min(...ys) + Math.max(...ys)) / 2]; }
        else if (Array.isArray(it.pts) && it.pts.length) { const q = it.pts.filter(Array.isArray); c0 = [q.reduce((a, v) => a + +v[0], 0) / q.length, q.reduce((a, v) => a + +v[1], 0) / q.length]; }
        else if (isNum(+it.wd) && isNum(+it.ht)) c0 = [ox + it.wd / 2, oy + it.ht / 2]; else if (it.x != null && it.y != null) c0 = [ox, oy]; }
      if (c0) { let [bx, by] = c0; if (B.crop) { bx = (bx - B.crop.x0) * B.crop.s; by = (by - B.crop.y0) * B.crop.s; }
        B.root.updateMatrixWorld(true); return B.root.localToWorld(new T.Vector3((bx / 100 - 0.5) * B.w, B.h - by / 100 * B.w, 0.012)); } }
    o.root.traverse(x => { if (hit) return; if (x.name === 'a:' + name) hit = x; });
    if (!hit) o.root.traverse(x => { if (hit) return; if (x.name && x.name.toLowerCase() === name.toLowerCase()) hit = x; });
    if (!hit) o.root.traverse(x => { if (hit) return; if (x.name && x.name.toLowerCase().startsWith(name.toLowerCase())) hit = x; });
    o.root.updateMatrixWorld(true);
    if (hit) { if (hit.isMesh || hit.children.length) { const b = new T.Box3().setFromObject(hit); if (!b.isEmpty()) return b.getCenter(new T.Vector3()); } return hit.getWorldPosition(new T.Vector3()); }
    const b = this._box(o), c = b.getCenter(new T.Vector3());
    const G6 = { top: [c.x, b.max.y, c.z], bottom: [c.x, b.min.y, c.z], left: [b.min.x, c.y, c.z], right: [b.max.x, c.y, c.z], front: [c.x, c.y, b.max.z], back: [c.x, c.y, b.min.z], center: [c.x, c.y, c.z] };
    return G6[name] ? new T.Vector3(...G6[name]) : null;
  }
  _refPoint(ref) { if (typeof ref !== 'string') return null; const dot = ref.indexOf('.'); if (dot <= 0) return null; const o = this._get(ref.slice(0, dot)); if (!o) return null; const p = this._partPoint(o, ref.slice(dot + 1)); if (!p) this._issue('「' + o.id + '」沒有叫「' + ref.slice(dot + 1) + '」的部位（看說明書上的部位名稱）'); return p; }
  /* 物件說明書：給模型看的尺寸、朝向、部位（位置是相對底部中心，公分） */
  _sheet(o) {
    o.root.updateMatrixWorld(true); const b = this._box(o), sz = b.getSize(new T.Vector3()), base = new T.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
    const SKIP = /^(Scene|RootNode|root|Sketchfab|mesh_?\d*|node_?\d*|Object_?\d*|Group|defaultMaterial)$/i, names = [], cnt = new Map();
    o.root.traverse(x => { if (!x.name || SKIP.test(x.name) || /^\d+$/.test(x.name)) return; const n = x.name.replace(/^a:/, ''), k = n.replace(/[_\s.]*\d+$/, '') || n; names.push([x.name, n, k]); cnt.set(k, (cnt.get(k) || 0) + 1); });
    const parts = {}; for (const [raw, n, k] of names) { if (Object.keys(parts).length >= 16) break; const key = !raw.startsWith('a:') && cnt.get(k) > 3 ? k : n; if (key in parts) continue; const p = this._partPoint(o, key === k && key !== n ? n : n); if (p) parts[key] = p.sub(base).toArray().map(v => Math.round(v * 1000) / 10); }
    const ax = ['x', 'y', 'z'], dims = sz.toArray(), long = ax[dims.indexOf(Math.max(...dims))];
    return { size_cm: dims.map(v => Math.round(v * 1000) / 10), long_axis: long, parts };
  }
  _origin(o) { return o && o.zone ? o.zone.origin : (this.zones.get(this.zone) || { origin: new T.Vector3() }).origin; }
  /* 轉軸（pivot）：曲柄、槓桿、門、擺臂繞固定點轉，不是繞自己的中心。回傳場景座標（跟 root.position 同一套） */
  _pivotL(o) { const v = o && o.spec && o.spec.pivot; if (v == null) return null; if (typeof v === 'string') { const w = this._resolveLook(v); return w ? w.sub(this._origin(o)) : null; } return V(v); }
  _zoneOrigin(zn = this.zone) { const Z = this.zones.get(zn); return Z ? Z.origin : new T.Vector3(); }
  /* 場景多時把遠的卸下（只留描述，飛回來再重建），省記憶體 */
  _unloadFar(keep) {
    const loaded = [...this.zones.values()].filter(z => z.loaded); if (loaded.length <= 3) return;
    const pos = this.cam.pos; loaded.sort((a, b) => b.origin.distanceTo(pos) - a.origin.distanceTo(pos));
    for (const Z of loaded) { if (keep.has(Z.name) || [...this.zones.values()].filter(z => z.loaded).length <= 3) continue;
      for (const o of [...this.objs.values()]) if (o.zone === Z) { Z.root.remove(o.root); this._dispose(o); this.objs.delete(o.fk); }
      Z.loaded = false; this.log('[場景] 卸下 ' + Z.name); }
  }
  _reload(Z) { if (Z.loaded) return; Z.loaded = true; for (const sp of Z.specs.values()) this.upsert(sp, Z); this.log('[場景] 重新載入 ' + Z.name); }

  upsert(spec, Z, defer = false) {
    Z = Z || this._zoneOf(this._loadZone || 'A');
    /* 寫法容錯：模型常把 shape 寫成 type／kind。認得就照它的意思做；真的看不懂（或把動作當成物件）就回報，不要默默變成一個方塊 */
    /* 參數包在 params／props／opts 裡（很多 API 的習慣）：攤平成物件自己的參數，模型原本寫在外層的優先 */
    if (spec) for (const k of ['params', 'props', 'opts', 'options']) if (spec[k] && typeof spec[k] === 'object' && !Array.isArray(spec[k])) { const { [k]: P, ...rest } = spec; spec = Object.assign({}, P, rest); }
    /* 看板加內容：同一個看板 id 寫 append:true，新 items 接在原本的後面（追問時在同一張圖上加線、加註，不用重寫整張） */
    /* 邊寫邊畫會把同一段重複套用好幾次：記住這次追加前的原稿，同一份追加（第一個新項目相同）就從原稿重新接，不會越疊越多 */
    /* 後面段落才追加的看板內容：等那一段開始才加上去（不然會提早露出，而且換掉正在畫的看板） */
    /* append:true 寫在一個還不存在的看板 id 上：那就是一張新看板（不是接在誰後面），當一般看板建；不然後面那一段會把自己的內容再接一次、而且換掉正在淡入的那張（整張不見） */
    if (spec && spec.append && !Z.specs.has(String(spec.id))) { const { append, ...r } = spec; spec = Object.assign(r, { _fromAppend: 1 }); }
    if (spec && spec.append && defer && Z.specs.has(String(spec.id))) return this.objs.get(Z.name + '/' + String(spec.id)) || null;
    if (spec && spec.append && Array.isArray(spec.items) && Z.specs.has(String(spec.id))) { const id = String(spec.id), prev = Z.specs.get(id) || {}; const { append, ...rest } = spec;
      const A = Z.appends || (Z.appends = new Map()), was = A.get(id), first = JSON.stringify(spec.items[0] || null);
      const base = was && was.first === first ? was.base : (Array.isArray(prev.items) ? prev.items : []); A.set(id, { first, base });
      spec = Object.assign({}, prev, rest, { items: base.concat(spec.items), shape: prev.shape || 'board' }); }
    /* 一排相同的東西（長條、座位、晶格、階梯、琴鍵…）：n 個複製品，each 裡的欄位用式子算（變數 i、n 與 vars） */
    if (spec && spec.each && typeof spec.each === 'object' && spec.n != null) { this._repeat(spec, Z, defer); return null; }
    /* 欄位本身就說明了是什麼：有 nets 是電路、有 items 是看板、有 through 是導線（就算模型把它寫成 find 或別的 shape） */
    if (spec && Array.isArray(spec.nets) && spec.shape !== 'circuit') { const { find, ...rest } = spec; spec = Object.assign(rest, { shape: 'circuit' }); }
    else if (spec && Array.isArray(spec.items) && !spec.shape) { const { find, ...rest } = spec; spec = Object.assign(rest, { shape: 'board' }); }
    else if (spec && Array.isArray(spec.through) && !spec.shape) { const { find, ...rest } = spec; spec = Object.assign(rest, { shape: 'wire' }); }
    if (spec && !spec.shape && !spec.find && !spec.code && !spec.glb) { const alt = typeof spec.type === 'string' ? spec.type : null;
      if (alt) spec = Object.assign({}, spec, { shape: alt });
      else if (!spec.size) { this._issue('物件「' + spec.id + '」沒有寫 shape（或 find／code），不知道要做什麼'); return null; } }
    if (spec && (spec.shape === 'circuit' || (spec.shape === 'wire' && Array.isArray(spec.nets)))) { this._circuit(spec, Z, defer); return null; }
    if (spec && ACTION_WORDS.has(spec.shape)) { this._issue('「' + spec.id + '」：' + spec.shape + ' 是動作，要寫在段落的 do 裡（例 {"' + spec.shape + '":…}），不是 objs 裡的物件'); return null; }
    const id = String(spec.id), fk = Z.name + '/' + id, key = JSON.stringify(spec), old = this.objs.get(fk);
    Z.specs.set(id, spec);
    if (old && old.key === key) return old;
    let o;
    try { o = this._build(spec); } catch (e) { this._issue('物件「' + id + '」做不出來：' + e.message); return null; }
    if (!o) return null;
    o.id = id; o.fk = fk; o.key = key; o.spec = spec; o.zone = Z;
    if (old) { o.opacity = old.opacity; o.root.position.copy(old.root.position); if (spec.rot == null && spec.axis == null) o.root.quaternion.copy(old.root.quaternion);   // 重寫時以新寫的角度為準，沒寫才沿用舊的（物理轉過的角度）
      if (old.board && o.board) { o.board.stepTo = old.board.stepTo; o.board.reveal = old.board.reveal; o.board.hl = old.board.hl; o.board.time = old.board.time; }   // 看板重寫（加內容）：已經出現的不重畫一次
      this._dispose(old); Z.root.remove(old.root); if (spec.at || spec.on || spec.beside) this._place(o); }
    else { this._place(o); o.opacity = 0; if (defer) o.deferred = true; else if (!spec.hide) this.tween(0, 0.6, p => this._setOpacity(o, p), 'out', o); }
    this.objs.set(fk, o); Z.root.add(o.root); this._setOpacity(o, o.opacity || 0);
    if (o.kind === 'liquid') { try { this._fillLiquid(o); } catch (e) { this._issue('液體「' + id + '」做不出來：' + e.message); } }
    if (!old && SOLID.has(o.kind)) this._resolveOverlap(o);
    return o;
  }
  /* 液體：倒進任何容器（碗、杯、燒杯、瓶子、素材庫模型都行）。從容器中心往外打射線量內壁，照內壁的形狀長出液面，
     模型只要寫 in 與 level（0~1 滿的程度），不用自己算半徑和高度；容器晚到或移動了會重算 */
  _fillLiquid(o) {
    const s = o.spec, box = this._get(s.in, o.zone && o.zone.name); if (!box) { this._issue('液體「' + o.id + '」找不到容器「' + s.in + '」'); return; }
    box.root.updateMatrixWorld(true); const ms = []; box.root.traverse(x => { if (x.isMesh && x.visible !== false) ms.push(x); }); if (!ms.length) return;
    const bb = new T.Box3().setFromObject(box.root), cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, top = bb.max.y;
    const sides = []; for (const m of ms) for (const mt of (Array.isArray(m.material) ? m.material : [m.material])) if (mt) { sides.push([mt, mt.side]); mt.side = T.DoubleSide; }
    const rc = new T.Raycaster(); let y0 = bb.min.y, last = Math.min(bb.max.x - cx, bb.max.z - cz); const prof = [];
    try {
      rc.set(new T.Vector3(cx, top + 0.01, cz), new T.Vector3(0, -1, 0)); const hf = rc.intersectObjects(ms, false); if (hf.length) y0 = hf[0].point.y;
      const D = Math.max(1e-3, top - y0), lv = clamp(isNum(s.level) ? +s.level : 0.6, 0.02, 0.98), yL = y0 + (isNum(s.h) ? Math.min(+s.h, D * 0.98) : D * lv);
      const K = 14, dirs = [0, 1, 2, 3, 4, 5].map(k => new T.Vector3(Math.cos(k * Math.PI / 3), 0, Math.sin(k * Math.PI / 3)));
      for (let i = 0; i <= K; i++) { const y = y0 + 0.0015 + (yL - y0 - 0.0015) * i / K; let r = Infinity;
        for (const d of dirs) { rc.set(new T.Vector3(cx, y, cz), d); const h = rc.intersectObjects(ms, false)[0]; if (h) r = Math.min(r, h.distance); }
        if (!isFinite(r)) r = last; last = r; prof.push(new T.Vector2(Math.max(0.0005, r * 0.985), y - y0)); }
    } finally { for (const [mt, sd] of sides) mt.side = sd; }
    const pts = [new T.Vector2(0, 0.0015), ...prof, new T.Vector2(0, prof[prof.length - 1].y)];
    const m = o.root.getObjectByName('liquid'); if (m) { m.geometry.dispose(); m.geometry = new T.LatheGeometry(pts, 48); }
    o.root.position.set(cx, y0, cz).sub(this._origin(o)); o.root.updateMatrixWorld(true);
    o.half = new T.Vector3(last, (pts[pts.length - 1].y) / 2, last); o.cy = o.half.y;
  }
  /* 電路＝接點清單（netlist）：每個 net 是一組「接在一起的接點」（"r1.a"、"bat.+"…）。任何電路（串並聯、電橋、電晶體放大、邏輯閘）都能這樣寫：
     引擎把同一個 net 的接點依序兩兩用導線接起來；之後 flow／tint／remove 寫電路的 id 就作用在它全部的導線上。 */
  _circuit(spec, Z, defer = false) {
    const id = String(spec.id), nets = (Array.isArray(spec.nets) ? spec.nets : []).filter(n => Array.isArray(n) && n.length >= 2);
    if (!nets.length) { this._issue('電路「' + id + '」沒有 nets（每個 net 是至少兩個接點，例 ["bat.+","r1.a"]）'); return; }
    const ids = []; nets.forEach((n, k) => { for (let j = 0; j < n.length - 1; j++) { const wid = id + '_' + (k + 1) + '_' + (j + 1); ids.push(wid);
      const w = { id: wid, shape: 'wire', through: [String(n[j]), String(n[j + 1])], _net: true };   /* 接點清單展開的導線：同一個元件的兩支腳寫在同一組＝短路，不是「穿過元件」 */ for (const key of ['color', 'r', 'emit', 'hide', 'mat']) if (spec[key] != null) w[key] = spec[key]; this.upsert(w, Z, defer); } });
    this.groups = this.groups || new Map(); this.groups.set(id, ids);
  }
  _repeat(spec, Z, defer = false) {
    const id = String(spec.id), N = Math.max(0, Math.min(400, Math.round(+spec.n || 0)));
    this.repSpecs = this.repSpecs || new Map(); this.repSpecs.set(id, Object.assign({}, spec));
    const vars = spec.vars && typeof spec.vars === 'object' ? Object.entries(spec.vars) : [];
    const ids = []; let err = null;
    try {
      const names = ['i', 'n']; const vf = vars.map(([k, v]) => { const f = typeof v === 'string' ? compileExpr(v, names.slice()) : () => +v; names.push(k); return f; });
      const ef = Object.entries(spec.each).map(([k, v]) => [k, typeof v === 'string' && (names.includes(v.trim()) || !/^(#|[a-z]+$)/i.test(v)) ? compileExpr(v, names.slice()) : null, v]);   // 純字母：是變數名（r、h、w）就算式子，不然是顏色／材質名
      const { each, vars: _v, n: _n, id: _id, ...base } = spec; const f0 = this._get(id + '_0', Z.name), shown = !defer && f0 && f0.opacity > 0.5;
      for (let i = 0; i < N; i++) { const env = [i, N]; for (const f of vf) env.push(f(...env));
        const c = Object.assign({}, base, { id: id + '_' + i, _grp: id }); for (const [k, f, v] of ef) c[k] = f ? f(...env) : v;
        ids.push(c.id); const had = this._get(c.id); const o = this.upsert(c, Z, defer);
        if (o && !had && shown && !c.hide) { const cid = c.id; this.tween(0, 0.35, p => { const q = this._get(cid, Z.name); if (q) this._setOpacity(q, Math.max(q.opacity, p)); }, 'out'); } }   // 已經在畫面上的一排東西變多：新的直接淡入
    } catch (e) { err = e.message; }
    if (err) this._issue('「' + id + '」的 each／vars 式子有問題：' + err);
    for (const o of [...this.objs.values()]) { const m = o.id && String(o.id).startsWith(id + '_') && /^\d+$/.test(String(o.id).slice(id.length + 1)); if (m && +String(o.id).slice(id.length + 1) >= N && o.zone === Z) { o.root.parent && o.root.parent.remove(o.root); this._dispose(o); this.objs.delete(o.fk); } }
    this.groups = this.groups || new Map(); this.groups.set(id, ids);
  }
  remove(id, dur = 0.5) {
    const o = this._get((id)) || this._get(id); if (!o) return;
    this.tween(0, Math.max(0.4, dur), p => this._setOpacity(o, o._op0 * (1 - p)), 'inout', null, () => { o.root.parent && o.root.parent.remove(o.root); this._dispose(o); this.objs.delete(o.fk); }, () => { o._op0 = o.opacity; });
  }
  _dispose(o) { o.root.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }

  /* 建立物件：統一的高品質積木。原點＝底面中心（方便放在桌上、斜面上）。 */
  _build(s) {
    const shape = s.shape || (s.find ? 'asset' : s.code ? 'code' : s.glb ? 'glb' : 'box');
    const root = new T.Group(); root.name = String(s.id);
    const o = { kind: shape, root, mats: [], mass: isNum(s.mass) ? s.mass : 1, opacity: 1, dim: 1, tint: 0, fadeIn: 1, spec: s };   // spec 先放上：建立途中的轉向（_poseQ）要讀 rot／axis
    const mat = (name, color) => { const m = makeMaterial(name, color); o.mats.push(m); return m; };
    const mesh = (geo, m, y = 0) => { const x = new T.Mesh(geo, m); x.position.y = y; x.castShadow = x.receiveShadow = true; root.add(x); return x; };
    const col = s.color === 'accent' ? this.accent : s.color;
    const sz = Array.isArray(s.size) ? s.size.map(Number) : null;
    switch (shape) {
      case 'box': case 'plank': { const [w, h, d] = sz || (shape === 'plank' ? [0.6, 0.03, 0.15] : [0.2, 0.2, 0.2]); mesh(roundedBox(w, h, d, s.round), mat(s.mat || (col ? 'plastic' : 'wood'), col), h / 2); o.half = new T.Vector3(w / 2, h / 2, d / 2); break; }
      case 'ball': { const r = +s.r || 0.08; mesh(new T.SphereGeometry(r, 48, 32), mat(s.mat || 'steel', col), r); o.half = new T.Vector3(r, r, r); o.round = true; break; }
      case 'cyl': { const r = +s.r || 0.08, h = +s.h || 0.16; mesh(bevelCylinder(r, h, null, s.rTop != null ? +s.rTop : r), mat(s.mat || 'aluminum', col), h / 2); o.half = new T.Vector3(r, h / 2, r); break; }
      case 'cone': { const r = +s.r || 0.08, h = +s.h || 0.18; mesh(new T.ConeGeometry(r, h, 48), mat(s.mat || 'plastic', col), h / 2); o.half = new T.Vector3(r, h / 2, r); break; }
      case 'torus': { const r = +s.r || 0.1, t = +s.tube || 0.025; const m = mesh(new T.TorusGeometry(r, t, 24, 64), mat(s.mat || 'steel', col), r + t); o.ring = { r, t, m }; o.half = new T.Vector3(r + t, r + t, t); void m; break; }
      case 'ramp': { const len = +s.len || 0.8, deg = clamp(+s.deg || 30, 3, 75), w = +s.w || 0.3; const { geo, h } = wedge(len, deg, w); mesh(geo, mat(s.mat || (col ? 'plastic' : 'wood'), col), 0); o.ramp = { len, deg, w, h }; o.half = new T.Vector3(len / 2, h / 2, w / 2); o.cy = h / 2; break; }
      case 'liquid': { const x = mesh(new T.LatheGeometry([new T.Vector2(0, 0), new T.Vector2(0.01, 0), new T.Vector2(0, 0.01)], 8), mat(s.mat || 'water', col || '#7fb8e6'), 0); x.name = 'liquid'; o.free = true; o.liquid = true; o.half = new T.Vector3(0.01, 0.005, 0.01); break; }
      case 'lathe': { const pts = (s.pts || [[0.05, 0], [0.05, 0.1]]).map(p => new T.Vector2(Math.max(0, +p[0]), +p[1])); mesh(new T.LatheGeometry(pts, 64), mat(s.mat || 'ceramic', col), 0); const rx = Math.max(...pts.map(p => p.x)), hy = Math.max(...pts.map(p => p.y)); o.half = new T.Vector3(rx, hy / 2, rx); o.cy = hy / 2; break; }
      case 'extrude': { const pts = s.pts || [[0, 0], [0.2, 0], [0.1, 0.15]]; const sh = new T.Shape(pts.map(p => new T.Vector2(+p[0], +p[1]))); const d = +s.depth || 0.05, b = Math.min(0.006, d * 0.15); const geo = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 24 }); geo.computeBoundingBox(); const bb = geo.boundingBox;
        /* 模型用自己的座標畫輪廓（原點就在圖形上：扇形的尖端是太陽、三角形的頂點是支點）：照原座標放，不移到中心，別的東西才對得上 */
        o.ownCoords = !!s.pts && bb.min.x <= 1e-6 && bb.max.x >= -1e-6 && bb.min.y <= 1e-6 && bb.max.y >= -1e-6;
        if (!o.ownCoords) geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2); else geo.translate(0, 0, -(bb.min.z + bb.max.z) / 2); mesh(geo, mat(s.mat || 'plastic', col), 0); o.half = new T.Vector3((bb.max.x - bb.min.x) / 2, (bb.max.y - bb.min.y) / 2, (bb.max.z - bb.min.z) / 2); o.cy = o.half.y; break; }
      case 'tube': { const pts = (s.pts || [[0, 0, 0], [0.2, 0.1, 0]]).map(V); const cur = new T.CatmullRomCurve3(pts); mesh(new T.TubeGeometry(cur, Math.max(16, pts.length * 12), +s.r || 0.01, 16, false), mat(s.mat || 'steel', col), 0); o.free = true; o.looseCheck = 1.5; break; }
      case 'wire': { /* 導線：依序接過 through 的元件（close:true 接回第一個），端點由引擎找接頭，保證接好 */
        const thr = (Array.isArray(s.through) ? s.through : [s.from, s.to]).filter(x => x != null).map(String);
        o.wire = { thr, close: !!s.close, r: +s.r || 0 }; o.linkMat = mat(s.mat || 'copper', col); o.free = true; break; }
      case 'rod': case 'rope': case 'spring': { o.link = { a: s.from, b: s.to, r: +s.r || (shape === 'rope' ? 0.004 : shape === 'spring' ? 0.03 : 0.008), turns: +s.turns || 10, wire: +s.wire || 0.004 }; o.linkMat = mat(s.mat || (shape === 'rope' ? 'fabric' : 'steel'), col || (shape === 'rope' ? '#c9b48a' : null)); o.free = true; break; }
      case 'board': { const B = this._buildBoard(s); o.board = B; root.add(B.root); B.mats.forEach(m => o.mats.push(m)); o.half = new T.Vector3(B.w / 2, B.h / 2, 0.01); o.cy = B.h / 2; o.face = s.face; break; }
      case 'arrow': { o.arrow = this._arrowMesh(mat(s.mat || 'ink', col || (this.look && this.look.line) || '#f3f3f1'), +s.r || 0.012, true); root.add(o.arrow); o.vec = { from: s.from, to: s.to, dir: s.dir, len: s.len }; o.free = true; break; }
      case 'force': { o.arrow = this._arrowMesh(mat('ink', col || (this.look && this.look.line) || '#f3f3f1'), +s.r || 0, true); root.add(o.arrow); o.force = { on: s.on, kind: s.kind || 'applied', dir: s.dir, mag: s.mag, to: s.to, mu: s.mu }; o.free = true; break; }
      case 'bar': { const w = +s.w || 0.06, hmax = +s.h || 0.3, frac = clamp((+s.value || 0) / (+s.max || 1), 0, 1.5); const m = mesh(roundedBox(w, 1, w, w * 0.12), mat(s.mat || 'matte', col || '#f3f3f1'), 0.5); o.bar = { w, h: hmax * frac, mesh: m, k: s.grow === false ? 1 : 0, from: s.from }; m.scale.y = Math.max(1e-3, o.bar.h * o.bar.k); m.position.y = m.scale.y / 2; o.half = new T.Vector3(w / 2, o.bar.h / 2, w / 2); o.cy = o.bar.h / 2; break; }
      case 'axes': { const L = Array.isArray(s.len) ? s.len.map(Number) : [+s.len || 0.5, +s.len || 0.5, +s.len || 0.5], m = mat('ink', col || '#e9e9e6'); const r = +s.r || 0.006;
        [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((d, i) => { if (!L[i]) return; const a = this._arrowMesh(m, r); this._setArrow(a, new T.Vector3(), new T.Vector3(...d).multiplyScalar(L[i])); root.add(a); });
        o.free = true; o.half = new T.Vector3(L[0] / 2, L[1] / 2, L[2] / 2); break; }
      case 'curve': { const f = mathFn(s.fn || '[t, 0, 0]', ['t']); const [t0, t1] = s.t || [0, 1]; const pts = []; for (let i = 0; i <= 160; i++) { const t = t0 + (t1 - t0) * i / 160, p = f(t); if (Array.isArray(p) && p.every(isFinite)) pts.push(new T.Vector3(+p[0], +p[1], +p[2])); }
        if (pts.length < 2) throw new Error('曲線算不出點'); const cur = new T.CatmullRomCurve3(pts); const m = mesh(new T.TubeGeometry(cur, 240, +s.r || 0.008, 12, false), mat(s.mat || 'ink', col || '#f3f3f1'), 0); o.curve = { mesh: m, k: s.grow === false ? 1 : 0, pts: pts.map(v => v.clone()) }; m.geometry.setDrawRange(0, o.curve.k >= 1 ? Infinity : 0); o.free = true; break; }
      case 'surface': { const f = mathFn(s.fn || '0', ['x', 'z']); const [x0, x1] = s.x || [-0.5, 0.5], [z0, z1] = s.z || [-0.5, 0.5], n = 80; const geo = new T.PlaneGeometry(1, 1, n, n); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = x0 + (p.getX(i) + 0.5) * (x1 - x0), z = z0 + (p.getZ(i) + 0.5) * (z1 - z0); let y = +f(x, z); if (!isFinite(y)) y = NaN; p.setXYZ(i, x, y, z); }
        /* 值域裁切（像畫函數圖設 zlim）：給了 y:[下,上] 照它；沒給就以所有點的中位數為準（中心剛好是奇點也不怕）、上下各 1.5 倍定義域寬，1/x 這類爆掉的地方不會把整張圖撐到幾百公尺。超出的三角形不畫 */
        { const ys = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (isFinite(y)) ys.push(y); } ys.sort((a, b) => a - b); const yc = ys.length ? ys[ys.length >> 1] : NaN, sp = 1.5 * Math.max(x1 - x0, z1 - z0), [ya, yb] = Array.isArray(s.y) && s.y.length === 2 ? [+s.y[0], +s.y[1]] : isFinite(yc) ? [yc - sp, yc + sp] : [-sp, sp];
          const bad = (i) => { const y = p.getY(i); return !(y >= ya - 1e-6 && y <= yb + 1e-6); }; const idx = geo.index.array; let cut = false; for (let i = 0; i < p.count; i++) if (bad(i)) { cut = true; break; }
          if (cut) { const keep = []; for (let t = 0; t < idx.length; t += 3) if (!bad(idx[t]) && !bad(idx[t + 1]) && !bad(idx[t + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]); for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, isFinite(y) ? Math.min(Math.max(y, ya), yb) : Math.min(Math.max(0, ya), yb)); } geo.setIndex(keep); /* 沒畫的點也收進值域，外框才不會被它們撐大 */ } }
        geo.computeVertexNormals(); const m = mat(s.mat || 'plastic', col || '#d9dde2'); m.side = T.DoubleSide; mesh(geo, m, 0); o.free = true; break; }
      case 'asset': { const h = +s.h || 0.25; o.half = new T.Vector3(h / 2, h / 2, h / 2); o.cy = h / 2; this._loadAsset(o, s, mat); break; }
      case 'glb': { const h = +s.h || 0.2; o.half = new T.Vector3(h / 2, h / 2, h / 2); o.cy = h / 2; this._loadGLB(o, s.glb || s.url, h, mat); break; }
      case 'code': { o.half = new T.Vector3(0.1, 0.1, 0.1); o.cy = 0.1; this._runCode(o, s.code, mat); break; }
      default: throw new Error('沒有「' + shape + '」這種形狀');
    }
    if (o.half && o.cy == null) o.cy = o.half.y;
    /* 發光：emit 讓材質自己發光（導線、光束）；glow 在稜線加發光細線（配合輝光） */
    if (s.emit) { const ec = new T.Color(s.emit === true ? (col || this.accent) : s.emit === 'accent' ? this.accent : s.emit); for (const m of o.mats) if (m.emissive) { m.emissive = ec.clone(); m.emissiveIntensity = isNum(s.emitI) ? s.emitI : 2.2; } }
    if (s.glow) { const gc = new T.Color(s.glow === 'accent' ? this.accent : s.glow).multiplyScalar(isNum(s.glowI) ? s.glowI : 1.5); const lm = new T.LineBasicMaterial({ color: gc, transparent: true }); o.mats.push(lm);
      root.traverse(x => { if (x.isMesh && !x.userData.edge) { const e = new T.LineSegments(new T.EdgesGeometry(x.geometry, 28), lm); e.userData.edge = true; e.position.copy(x.position); e.rotation.copy(x.rotation); e.scale.copy(x.scale); x.parent.add(e); } }); }
    /* 轉向：轉在內層 pose 上，再把最低點對齊底部中心，所以放倒的圓柱、斜放的物體放到地上或斜面上都不會陷進去或浮起來 */
    if (Array.isArray(s.rot) || s.axis != null) { const e = new T.Euler((+(s.rot || [])[0] || 0) * DEG, (+(s.rot || [])[1] || 0) * DEG, (+(s.rot || [])[2] || 0) * DEG, 'YXZ');
      if (shape === 'glb' || shape === 'asset') { /* 素材載完後在 _pose 轉（轉完重新貼地） */ }
      else if (o.free || o.board || shape === 'code') root.rotation.copy(e);
      else { const pose = new T.Group(); pose.name = 'pose'; [...root.children].forEach(ch => pose.add(ch)); root.add(pose); pose.quaternion.copy(this._poseQ(o, pose)); pose.updateMatrixWorld(true);
        const bb = new T.Box3().setFromObject(pose); if (!o.ownCoords) pose.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
        const sz = bb.getSize(new T.Vector3()); o.half = sz.multiplyScalar(0.5); o.cy = o.half.y; o.pose = pose; } }
    if (isNum(s.scale)) root.scale.setScalar(s.scale);
    if (s.label && typeof s.label === 'string') o.autoLabel = s.label;
    return o;
  }
  /* onTop：受力箭頭、向量畫在最上層，不會被物體擋住或穿進物體（像說明影片的受力圖） */
  _arrowMesh(m, r, onTop) {
    const g = new T.Group(); g.userData.r = r;
    if (onTop) { m.depthTest = false; m.depthWrite = false; m.transparent = true; }
    const shaft = new T.Mesh(bevelCylinder(1, 1, 0.15), m); const head = new T.Mesh(new T.ConeGeometry(1, 1, 32), m);
    if (onTop) { shaft.renderOrder = head.renderOrder = 10; }
    shaft.castShadow = head.castShadow = true; g.add(shaft, head); g.userData.shaft = shaft; g.userData.head = head; return g;
  }
  _setArrow(g, a, b, rr) {
    const d = new T.Vector3().subVectors(b, a), L = d.length(); if (L < 1e-5) { g.visible = false; return; } g.visible = true;
    const r = rr || g.userData.r || clamp(L * 0.045, 0.006, 0.05), hl = Math.min(L * 0.35, r * 5.5);
    const { shaft, head } = g.userData;
    shaft.scale.set(r, L - hl, r); shaft.position.set(0, (L - hl) / 2, 0); head.scale.set(r * 2.6, hl, r * 2.6); head.position.set(0, L - hl / 2, 0);
    g.position.copy(a); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  }
  /* 素材庫：模型用英文描述想要的東西（find），引擎找最像的一個。程式產生的教學物件（kit）直接建；其他載入模型檔。
     找不到就回報，讓模型改用形狀或程式做。 */
  _loadAsset(o, s, mat) {
    const q = String(s.find || s.name || '');
    find3D(q).then((r) => {
      if (!r) { this._issue('素材庫找不到「' + q + '」，請換個英文說法，或改用形狀／code 做'); return; }
      o.asset = r.id;
      if (r.kit) {
        const K = KIT[r.kit]; let g; try { g = buildKit(K, (n, c) => mat(n, c || (s.color && s.color !== 'accent' ? s.color : null)), s); } catch (e) { this._issue('「' + o.id + '」做不出來：' + e.message); return; }
        o.kitName = r.kit; if (g.userData.gear) { o._gearG = g; o._gang = o._gang || 0; o._gearSeq = o._gearSeq || (this._gearN = (this._gearN || 0) + 1); } g.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; } });
        let bb = new T.Box3().setFromObject(g); const sz = bb.getSize(new T.Vector3());
        if (s.h) g.scale.setScalar(+s.h / Math.max(1e-6, sz.y));
        bb = new T.Box3().setFromObject(g); g.position.sub(new T.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2));
        this._pose(o, g); o._ready = true; this._setOpacity(o, o.opacity); return;
      }
      this._loadGLB(o, r.url, +s.h || r.h || 0.3, mat, true);
    });
  }
  /* 素材的方向：axis 寫「長軸要朝哪裡」（例如 '+x'＝說明書長軸的正端朝右），引擎自己算旋轉；rot 是額外的角度。
     轉完重新把最低點貼到底部中心，所以躺平的電池不會一半陷進地板。不用模型自己換算角度。 */
  _pose(o, g) {
    o._gv = (o._gv || 0) + 1;   // 形狀換了（素材載完）：每格的不穿模檢查要重新看它
    const s = o.spec || {}, pose = new T.Group(); pose.name = 'pose'; pose.add(g);
    pose.quaternion.copy(this._poseQ(o, g)); pose.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(pose); pose.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
    o.root.add(pose); const s2 = bb.getSize(new T.Vector3()); o.half = s2.multiplyScalar(0.5); o.cy = o.half.y; o.pose = pose;
    if (o.spec && (o.spec.at || o.spec.on || o.spec.beside)) this._place(o);
    this._replaceDeps(o);
  }
  _poseQ(o, g) {
    const s = o.spec || {}, q = new T.Quaternion();
    if (s.axis != null) { const sz = new T.Box3().setFromObject(g).getSize(new T.Vector3()), d = sz.toArray(), i = d.indexOf(Math.max(...d)); const from = new T.Vector3().setComponent(i, 1), to = dirVec(s.axis); if (to) q.setFromUnitVectors(from, to); else this._issue('「' + o.id + '」的 axis 看不懂：' + s.axis + '（用 +x -x +y -y +z -z）'); }
    if (Array.isArray(s.rot)) q.premultiply(new T.Quaternion().setFromEuler(new T.Euler((+s.rot[0] || 0) * DEG, (+s.rot[1] || 0) * DEG, (+s.rot[2] || 0) * DEG, 'YXZ')));
    return q;
  }
  _loadGLB(o, url, h, mat, noPh) {
    const ph = new T.Mesh(roundedBox(h * 0.8, h, h * 0.8), mat('matte', '#9a9a9a')); ph.position.y = h / 2; ph.visible = !noPh; o.root.add(ph);
    if (!url) { this._issue('glb 沒有網址'); return; }
    loadGLTF(url).then((src) => {
      const m = cloneScene(src); m.scale.set(1, 1, 1); m.position.set(0, 0, 0);
      const bb = new T.Box3().setFromObject(m), sz = bb.getSize(new T.Vector3()), k = h / Math.max(1e-6, sz.y);
      m.scale.setScalar(k); bb.setFromObject(m); m.position.sub(new T.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2));
      m.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; const ms = Array.isArray(x.material) ? x.material : [x.material]; ms.forEach(mm => o.mats.push(mm)); } });
      o.root.remove(ph); this._pose(o, m); o._ready = true; this._setOpacity(o, o.opacity);
    }, () => this._issue('模型 ' + url + ' 載入失敗，先用方塊代替'));
  }
  /* 模型自己寫的一小段 Three.js：放進 Web Worker 沙盒跑（拿掉網路、300ms 逾時、限制網格與頂點數），
     做好的幾何用 JSON 傳回主執行緒；材質寫 M('wood') 就套用引擎的 PBR 材質。（借自 Three-Live 的沙盒設計） */
  _runCode(o, code, mat) {
    const w = new Worker(new URL('./cine-sandbox.js' + new URL(import.meta.url).search, import.meta.url), { type: 'module' });
    const kill = setTimeout(() => { w.terminate(); this._issue('「' + o.id + '」的程式超過時間，已停止'); }, 1500);
    w.onmessage = (e) => {
      clearTimeout(kill); w.terminate(); const r = e.data;
      if (!r.ok) { this._issue('「' + o.id + '」程式錯誤：' + r.error); return; }
      const obj = new T.ObjectLoader().parse(r.json);
      obj.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; const nm = x.userData.mat; if (nm) x.material = mat(nm, x.userData.color); else o.mats.push(x.material); } });
      const bb = new T.Box3().setFromObject(obj); const c = bb.getCenter(new T.Vector3());
      /* 模型的程式座標盡量照原樣：它常拿同一套座標畫路徑、標位置（帶子中線在 y=0.11，小球就沿 y=0.11 走）。
         只有原點不在圖形範圍裡（整個畫偏了）才移回中心；陷進地面才往上抬，離地超過自己的高度才放回地面 */
      if (!o.spec.keepOrigin) { const sz0 = bb.getSize(new T.Vector3()), off = new T.Vector3();
        if (Math.abs(c.x) > sz0.x / 2 || Math.abs(c.z) > sz0.z / 2) { off.x = c.x; off.z = c.z; }
        if (bb.min.y < -0.002 || bb.min.y > Math.max(sz0.y, 0.02)) off.y = bb.min.y;
        obj.position.sub(off); }
      o.root.add(obj); const s = bb.getSize(new T.Vector3()); o.half = s.multiplyScalar(0.5); o.cy = o.half.y; this._setOpacity(o, o.opacity);
      /* 程式畫的東西是晚一點才有真正的形狀（建立時只是 10 公分的佔位）：形狀到了再檢查一次有沒有跟別的東西撞在一起（兩個齒輪疊在一起） */
      o._gv = (o._gv || 0) + 1; if (this.objs.get(o.fk) === o) { o.root.updateMatrixWorld(true); this._resolveOverlap(o); this._replaceDeps(o); }
    };
    w.onerror = (e) => { clearTimeout(kill); this._issue('「' + o.id + '」沙盒錯誤：' + (e.message || '')); };
    w.postMessage({ code: String(code || '') });
  }

  /* 放置：on 支撐物（斜面算坡度位置與角度、平面算頂面高度）、否則放地面。數學交給引擎。 */
  _place(o) {
    o._lastM = null; o._placed = true;   // 擺放是「設定位置」不是「移動」：附在上面的東西由 _replaceDeps 重擺，不要再跟著位移一次
    const s = o.spec; if (o.free && !s.at) return;
    /* 用關係擺放（引擎算座標）：at:"id.部位"（底部中心放到那個部位）、beside:{of:id, side:left|right|front|back, gap}（貼在旁邊） */
    if (typeof s.at === 'string' || (s.beside && s.beside.of != null)) { const p = this._relPos(o); if (p) { const sup = s.on != null ? this._get(s.on, o.zone && o.zone.name) : null; if (sup && !sup.ramp) p.y = this._box(sup).max.y;
      o.root.position.copy(p.sub(this._origin(o))); o.root.updateMatrixWorld(true); o.support = sup && !sup.ramp ? { id: sup.id, ramp: false, th: 0, sup } : null; return; } }
    const at = V(s.at) || new T.Vector3();
    const sup = s.on != null ? this._get(s.on, o.zone && o.zone.name) : null;
    o.support = null;
    if (sup && sup.ramp) {
      const { len, deg, h } = sup.ramp, th = deg * DEG, f = clamp(isNum(s.s) ? s.s : 0.6, 0, 1);
      const local = new T.Vector3(-len / 2 + f * len, f * h, isNum(s.z) ? s.z : 0);
      sup.root.updateWorldMatrix(true, false); sup.root.updateMatrix();
      o.root.position.copy(local.applyMatrix4(sup.root.matrix));
      const q = new T.Quaternion().setFromEuler(new T.Euler(0, 0, th)); o.root.quaternion.copy(sup.root.quaternion).multiply(q);
      o.support = { id: sup.id, ramp: true, th, len, s: f, sup };
    } else if (sup) {
      const bb = this._box(sup);
      o.root.position.set(s.at ? sup.root.position.x + at.x : sup.root.position.x, bb.max.y - this._origin(sup).y, s.at ? sup.root.position.z + at.z : sup.root.position.z);
      o.support = { id: sup.id, ramp: false, th: 0, sup };
    } else {
      const gy = this.set.ground == null ? 0 : this.set.ground;
      o.root.position.set(at.x, Array.isArray(s.at) && s.at.length > 2 && s.at[1] != null && (s.float || this.set.ground == null || +s.at[1] > 0) ? at.y : gy, at.z);
      if (this.set.ground != null && o.root.position.y <= gy + 1e-4 && !o.free) o.support = { ground: true, th: 0 };
    }
    o.root.updateMatrixWorld(true);
  }
  _relPos(o) {
    const s = o.spec;
    if (typeof s.at === 'string') { const p = this._refPoint(s.at); if (!p) return null; return p; }
    const of = this._get(s.beside.of); if (!of) { this._issue('「' + o.id + '」要放在「' + s.beside.of + '」旁邊，但找不到它'); return null; }
    const side = dirVec(s.beside.side || 'right') || new T.Vector3(1, 0, 0); side.y = 0; if (side.lengthSq() < 1e-8) side.set(1, 0, 0); side.normalize();
    const b = this._box(of), c = b.getCenter(new T.Vector3()), hs = b.getSize(new T.Vector3()).multiplyScalar(0.5), mine = o.half || new T.Vector3(0.05, 0.05, 0.05), gap = isNum(s.beside.gap) ? s.beside.gap : 0.015;
    const reach = Math.abs(side.x) * (hs.x + mine.x) + Math.abs(side.z) * (hs.z + mine.z) + gap;
    return new T.Vector3(c.x + side.x * reach, b.min.y, c.z + side.z * reach);
  }
  /* 有物件改了大小或位置（素材載完、轉向），跟著它擺的物件重新算位置 */
  /* 被參照的東西移動了（素材晚到、改參數、被墊高）：跟著它擺的東西重擺，而且一路往下傳（茶在碗裡、碗在桌上，桌子晚到兩個都要跟上） */
  _replaceDeps(o, seen = new Set()) { seen.add(o); for (const x of this.objs.values()) { if (seen.has(x) || x.zone !== o.zone || !x.spec) continue; const s = x.spec; if (x.liquid && String(s.in) === o.id) { try { this._fillLiquid(x); } catch (e) { } continue; } if ((typeof s.at === 'string' && s.at.split('.')[0] === o.id) || (s.beside && s.beside.of === o.id) || (s.on === o.id)) { this._place(x); this._replaceDeps(x, seen); } } }
  /* 附在別的東西上的（放在桌上、at 某物件、倒在碗裡、貼在表面、嵌在裡面）跟著主體一起動：地球公轉帶著地軸、推車帶著上面的箱子、翻轉的板子帶著上面的標記。
     主體這一格和上一格的位移（含旋轉）原樣套到附著物上；附著物自己正在跑動作就不碰 */
  _ridesOn(x, h) { if (x._att === h) return true; const s = x.spec || {}; if (x.support && !x.support.ground && (x.support.sup === h || x.support.id === h.id)) return true;
    return (typeof s.at === 'string' && s.at.split('.')[0] === h.id) || s.on === h.id || (x.liquid && String(s.in) === h.id) || (s.beside && s.beside.of === h.id); }
  _isMoving(o) { return (o._mvUntil || 0) > this.time || this.sims.some(q => q.o === o || (q.ids && q.ids.has(o.id))); }
  _follow() {
    const F = this._flw; if (!F || !F.ids.length) return; const os = F.ids.map(id => this._get(id)).filter(Boolean); if (!os.length) return;
    const mv = os.filter(o => this._isMoving(o)); if (mv.length < os.length || mv.some(o => o._around && this._get(o._around))) { F.last = null; return; }   // 繞著別的東西轉：整圈軌道由取景框住，不追著跑   // 一起看的東西有的沒在動（太陽＋地球的全景）：不跟，交給取景
    const cen = new T.Vector3(); for (const o of mv) cen.add(this._box(o).getCenter(new T.Vector3())); cen.divideScalar(mv.length);
    if (F.last) { const d = cen.clone().sub(F.last); if (d.lengthSq() > 1e-10) { if (this.cam.moving) F.off.add(d); else { this.cam.pos.add(d); this.cam.look.add(d); if (this._fit && this._fit.target) this._fit.target.look.add(d); } } }
    F.last = cen; }
  _carryRiders() {
    for (const h of this.objs.values()) { const r = h.root; r.updateMatrix();
      if (!h._lastM) { h._lastM = r.matrix.clone(); continue; } if (h._lastM.equals(r.matrix)) continue;
      const d = r.matrix.clone().multiply(h._lastM.clone().invert()); h._lastM.copy(r.matrix);
      for (const x of this.objs.values()) { if (x === h || x.zone !== h.zone || !this._ridesOn(x, h) || this.sims.some(q => q.o === x)) continue;
        x.root.updateMatrix(); const m = d.clone().multiply(x.root.matrix); m.decompose(x.root.position, x.root.quaternion, x.root.scale); x.root.updateMatrix(); } } }
  _box(o) { o.root.updateWorldMatrix(true, true); const b = new T.Box3(); o.root.traverse(x => { if (x.isMesh && x.visible !== false) { x.geometry.computeBoundingBox(); b.union(x.geometry.boundingBox.clone().applyMatrix4(x.matrixWorld)); } }); if (b.isEmpty()) b.setFromCenterAndSize(o.root.position, new T.Vector3(0.01, 0.01, 0.01)); return b; }
  _center(o) { return this._box(o).getCenter(new T.Vector3()); }
  /* 電路的通用規則（不分題目）：場景裡所有導線（circuit nets 展開的、wire through 寫接點的）合成一張接線圖，
     檢查短路、電源短路、斷路、沒有回路，回報模型；能解的電路用節點分析算出每段導線的電流，
     flow 的方向與快慢、電表指針都照算出來的電流（數學交引擎，模型寫的方向不算數）。 */
  _netlist(zn) {
    const comps = new Map(), segs = [], nets = []; let unknown = false;
    for (const w of this.objs.values()) { if (!w.wire || (w.zone && w.zone.name !== zn) || w.dead) continue; const thr = w.wire.thr;
      const ref = (r) => { const d = String(r).indexOf('.'); if (d < 0) return null; const id = r.slice(0, d), o = this._get(id, zn); if (!o) return null; const kn = o.kitName || ''; const P = PARTS[kn];
        if (!P) { unknown = true; if (!comps.has(id)) comps.set(id, { type: 'X', pins: [] }); const c = comps.get(id); const pn = r.slice(d + 1); if (!c.pins.includes(pn)) c.pins.push(pn); return id + '.' + pn; }
        const pn = pinOf(kn, r.slice(d + 1)); if (!pn) return null;
        if (!comps.has(id)) { const s = o.spec || {}; comps.set(id, { type: P.t, pins: P.pins.slice(), vf: P.vf, kind: s.kind, val: P.t === 'R' ? +(s.ohm || s.ohms || s.r || 0) : P.t === 'V' ? +(s.v || s.volt || s.volts || s.voltage || 1.5) : P.t === 'S' ? (s.open === true || s.closed === false || s.on === false ? 0 : 1) : 0,
          cap: P.t === 'C' ? (+s.uf ? s.uf * 1e-6 : +s.nf ? s.nf * 1e-9 : +s.pf ? s.pf * 1e-12 : +(s.farad || s.f || s.c) || 1e-4) : P.t === 'L' ? (+s.mh ? s.mh * 1e-3 : +s.uh ? s.uh * 1e-6 : +(s.henry || s.l) || 0.01) : 0 }); }
        return id + '.' + pn; };
      for (let i = 0; i < thr.length - 1; i++) { const a = ref(thr[i]), b = ref(thr[i + 1]); if (!a || !b) { if (String(thr[i]).indexOf('.') < 0 || String(thr[i + 1]).indexOf('.') < 0) unknown = true; continue; } if (a.split('.')[0] === b.split('.')[0] && !(w.spec && w.spec._net)) continue; nets.push([a, b]); segs.push({ w, i, a, b }); }
      if (w.wire.close && thr.length > 2) { const a = ref(thr[thr.length - 1]), b = ref(thr[0]); if (a && b && a.split('.')[0] !== b.split('.')[0]) { nets.push([a, b]); segs.push({ w, i: thr.length - 1, a, b }); } } }
    for (const [, c] of comps) if (c.type === 'X') c.pins.sort();
    return { comps, nets, segs, unknown };
  }
  _circuitTick(force) {
    if (!force && (this._ct || 0) > this.time) return; this._ct = this.time + (this._cdyn ? 0.08 : 0.5); const zn = this.zone; if (!zn) return;
    if ([...this.objs.values()].some(o => o.wire && o.zone && o.zone.name === zn && o.wire.thr.some(r => { const x = this._get(String(r).split('.')[0], zn); return x && x.spec && x.spec.find && !x._ready; }))) return;   // 元件還在載入
    const L = this._netlist(zn); if (!L.nets.length) { this._csol = null; return; }
    const sig = zn + JSON.stringify(L.nets) + JSON.stringify([...L.comps]), fresh = sig !== this._csig;
    if (!fresh && !this._cdyn) return; this._csig = sig;
    let sol;
    if (fresh) { this._cdyn = null; this._csol = null;
      const chk = checkCircuit(new Map([...L.comps].filter(([, c]) => c.type !== 'X')), L.nets, { lenient: L.unknown });
      for (const e of chk.errs) this._issue('電路' + e);
      if (L.unknown || chk.errs.length) return;
      /* 有電容、電感：做暫態（充放電、電流慢慢變），狀態（電容電壓、電感電流）跨開關切換保留；
         真實時間常數常常只有幾毫秒，引擎把模擬時間放慢到最大的時間常數約 3 秒（約 15 秒充飽）看得見（同一場景固定倍率，所以電容加大真的會變慢） */
      if ([...L.comps.values()].some(c => c.type === 'C' || c.type === 'L')) {
        const tc = [...timeConstants(L.comps, L.nets).values()].filter(x => isFinite(x) && x > 0), cs = this._cst && this._cst.zn === zn ? this._cst : (this._cst = { zn, vc: new Map(), il: new Map(), k: 0 });
        if (tc.length) { const tm = Math.max(...tc); if (!cs.k || tm / cs.k < 0.6 || tm / cs.k > 12) cs.k = tm / 3; cs.tmin = Math.min(...tc); }
        this._cdyn = { L, t: this.time, peak: 0 }; }
    }
    if (this._cdyn) { const D = this._cdyn, cs = this._cst; const L2 = D.L; let dtR = Math.min(0.5, Math.max(0, this.time - D.t)); D.t = this.time;
      if (!cs.k) { sol = solveCircuit(L2.comps, L2.nets); }
      else { const simT = dtR * cs.k, nSub = Math.max(1, Math.min(20, Math.ceil(simT / (cs.tmin / 4 || 1)))), dt = Math.max(1e-9, simT / nSub);
        for (let i = 0; i < nSub || !sol; i++) { sol = solveCircuit(L2.comps, L2.nets, { dt: dtR > 0 ? dt : (cs.tmin || 1) * 1e-4, vc: cs.vc, il: cs.il }); if (!sol.ok) break; if (dtR > 0) { cs.vc = sol.vc; cs.il = sol.il; } } } }
    else sol = solveCircuit(L.comps, L.nets);
    if (!sol || !sol.ok) { this._cdyn = null; return; }
    const L0 = L; { const L = this._cdyn ? this._cdyn.L : L0;
    /* 每段導線的電流：同一個接點組裡的導線是一棵樹，從某一側流進來的電流總和就是這段的電流（沿 through 的順序為正） */
    const inj = (pin) => { const [id, pn] = pin.split('.'), c = L.comps.get(id), I = sol.I.get(id) || 0; if (!c) return 0; const k = c.pins.indexOf(pn); return k === 0 ? I : k === 1 ? -I : 0; };   // 從導線流進元件的電流
    const adj = new Map(); for (const g of L.segs) { for (const [x, y] of [[g.a, g.b], [g.b, g.a]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push({ to: y, g }); } }
    const side = (from, block) => { let sum = 0; const seen = new Set([block]), st = [from]; seen.add(from); while (st.length) { const x = st.pop(); sum += inj(x); for (const e of adj.get(x) || []) if (!seen.has(e.to)) { seen.add(e.to); st.push(e.to); } } return sum; };
    const cur = new Map(); for (const g of L.segs) { const I = -side(g.a, g.b); cur.set(g, I); }   // a 那一側元件流進導線的電流總和 ＝ 從 a 流向 b
    let maxI = Math.max(1e-12, ...[...cur.values()].map(Math.abs));
    if (this._cdyn) { const D = this._cdyn; D.peak = Math.max(D.peak, maxI); maxI = D.peak;   /* 暫態：快慢照「這次切換以來最大的電流」比，電流變小粒子就真的變慢 */
      const cs = this._cst, pv = D.prevI || new Map(); let moving = !cs || !cs.k ? false : !D.prevI;
      for (const [id, c] of L.comps) { const I = sol.I.get(id) || 0; if ((c.type === 'C' && Math.abs(I) > 1e-3 * D.peak) || Math.abs(I - (pv.get(id) || 0)) > 1e-4 * D.peak) moving = true; }
      D.prevI = new Map(sol.I);
      if (!moving) this._cdyn = null; }   // 充飽／放完就停止每格解算
    this._csol = { cur, maxI, sol, L };
    /* 電表：模型沒寫 read 的，指針照算出來的電流偏轉（電橋平衡時檢流計停在中間） */
    for (const [id, c] of L.comps) if (c.type === 'M') { const o = this._get(id, zn); if (!o || (o.spec && o.spec.read != null)) continue; let nd = null; o.root.traverse(x => { if (x.name === 'needle') nd = x; }); if (!nd) continue; const I = sol.I.get(id) || 0; nd.rotation.z = -Math.max(-1, Math.min(1, I / (0.5 * maxI))) * 0.94; }
    }
  }
  /* 看板上的電路圖（sym＋wire）也走同一套電路規則：同一張圖的圖層合起來看，元件兩腳接在一起（短路）、電源被導線直接接通、電源沒有回路都回報。
     電路圖常把端點留給文字標註（Vin、輸出），所以沒接的接腳不報；邏輯閘、電晶體只看接法 */
  _boardCircuit(o) {
    const fam = o.layerOf ? [this._get(o.layerOf), ...[...this.objs.values()].filter(x => x.layerOf === o.layerOf)] : [o, ...[...this.objs.values()].filter(x => x.layerOf === o.id)];
    const items = fam.filter(Boolean).flatMap(x => (x.board && x.board.items) || []); const key = JSON.stringify(items.filter(it => it && (it.t === 'sym' || it.t === 'wire')));
    if (key === o._bcKey) return; o._bcKey = key; if (!items.some(it => it && it.t === 'wire')) { const ns = items.filter(it => it && it.t === 'sym' && PARTS[String(it.sym || '').toLowerCase()]).length; if (ns >= 3 && !items.some(it => it && it.t === 'net')) this._issue('看板「' + o.id + '」上有 ' + ns + ' 個電路元件卻沒有任何接線：用 {"t":"net","pins":["V.p","S1.a","S2.a"]} 寫哪些接腳接在一起（每個接點一個 net），線由引擎畫'); return; }
    if (fam.filter(Boolean).length === 1) { for (const m of logicCheck(o.board)) this._issue('看板「' + o.id + '」' + m); const dc = drawCheck(o.board, o.board.cv.getContext('2d')); o.board.drawIssues = dc; for (const m of dc) this._issue('看板「' + o.id + '」電路圖：' + m); }
    /* 元件數值：寫了 ohm／v 就用；沒寫就從符號旁的標註讀（「100Ω」「4.7kΩ」「6V」），電路圖上寫的數字就是題目給的數字 */
    const SI = { k: 1e3, K: 1e3, M: 1e6, m: 1e-3, u: 1e-6, 'µ': 1e-6, n: 1e-9 }, val = (it, t) => { const ex = t === 'R' ? (it.ohm ?? it.r) : t === 'V' ? (it.v ?? it.volt) : t === 'S' ? null : null; if (ex != null && isFinite(+ex)) return +ex;
      const m = String(it.text || '').match(/(-?[\d.]+)\s*([kKMmuµn]?)\s*(Ω|ohm|V|v)/); if (m && ((t === 'R' && /Ω|ohm/.test(m[3])) || (t === 'V' && /v/i.test(m[3])))) return +m[1] * (SI[m[2]] || 1); return 0; };
    const comps = new Map(); for (const it of items) if (it && it.t === 'sym' && it.id != null) { const sy = String(it.sym || '').toLowerCase(), P = PARTS[sy]; comps.set(String(it.id), P ? { type: P.t, pins: P.pins.slice(), vf: P.vf, label: it.text, val: P.t === 'S' ? (it.open === true || it.on === false ? 0 : 1) : val(it, P.t), kind: P.t === 'M' ? (/^[VvΩ]/.test(String(it.text || '')) ? 'v' : 'a') : undefined } : { type: 'X', pins: [] }); }
    const nets = [], segs = []; items.forEach((it) => { if (it && it.t === 'wire' && typeof it.from === 'string' && typeof it.to === 'string') { const r = (x) => { const [id, pn] = x.split('.'), c = comps.get(id); if (!c || c.type === 'X') return null; const sy = String((items.find(q => q && q.t === 'sym' && String(q.id) === id) || {}).sym || '').toLowerCase(); const p = pinOf(sy, pn); return p ? id + '.' + p : null; }; const a = r(it.from), b = r(it.to); if (a && b) { nets.push([a, b]); segs.push({ it, a, b }); } } });
    if (!nets.length) return;
    const chk = checkCircuit(new Map([...comps].filter(([, c]) => c.type !== 'X')), nets, { lenient: true });
    for (const e of chk.errs) if (!/沒有形成回路/.test(e) || ![...comps.values()].some(c => c.type === 'X' || c.type === 'G' || c.type === 'P')) this._issue('看板「' + o.id + '」電路' + e);
    /* 能解就解：每條導線（from→to 方向）的電流，看板上的流動照它走（電橋平衡那條不流、大電流流得快），跟 3D 電路同一套 */
    for (const x of fam.filter(Boolean)) if (x.board) x.board.wcur = null;
    if (chk.errs.length || [...comps.values()].some(c => c.type === 'X')) return;
    const sol = solveCircuit(comps, nets); if (!sol || !sol.ok) return;
    const inj = (pin) => { const [id, pn] = pin.split('.'), c = comps.get(id), I = sol.I.get(id) || 0; if (!c) return 0; const k = c.pins.indexOf(pn); return k === 0 ? I : k === 1 ? -I : 0; };
    const adj = new Map(); for (const g of segs) for (const [x, y] of [[g.a, g.b], [g.b, g.a]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push(y); }
    const side = (from, block) => { let sum = 0; const seen = new Set([block, from]), st = [from]; while (st.length) { const x = st.pop(); sum += inj(x); for (const y of adj.get(x) || []) if (!seen.has(y)) { seen.add(y); st.push(y); } } return sum; };
    const cur = new Map(); for (const g of segs) cur.set(g.it, -side(g.a, g.b)); const maxI = Math.max(1e-12, ...[...cur.values()].map(Math.abs));
    for (const x of fam.filter(Boolean)) if (x.board) { x.board.wcur = new Map(); for (const [it, I] of cur) if (x.board.items.includes(it)) x.board.wcur.set(it, { I: Math.abs(I) < 1e-9 * maxI ? 0 : I, rel: Math.abs(I) / maxI }); x.board.dirty = true; }
  }
  /* move 的直線路上擋著別的實心物件（月亮直直走會穿過地球、手要繞過杯子）：引擎自己繞過去（在擋住的地方加一個繞行點，距離＝兩者半徑和＋一點空隙），
     不靠模型猜路線；目的地就在對方身上（本來就要碰到它）的那個不算擋路 */
  _detour(o, p0, to) {
    const par = o.root.parent; if (!par || p0.distanceTo(to) < 1e-4) return []; par.updateMatrixWorld(true);
    const W = (v) => par.localToWorld(v.clone()), A = W(p0), B = W(to), dir = B.clone().sub(A), len = dir.length(); dir.normalize();
    const self = this._box(o), rs = self.getSize(new T.Vector3()).length() / 2, off = A.clone().sub(self.getCenter(new T.Vector3()));   // 物件中心跟 root 位置的差
    const ok = (x) => x !== o && SOLID.has(x.kind) && !x.board && !x.dead && !x._hidden && !x.deferred && x.root.visible && x.opacity > 0.05 && x.zone === o.zone && this.objs.get(x.fk) === x && !this._related(o, x);
    const vias = [];
    for (const x of this.objs.values()) { if (!ok(x)) continue; const bx = this._box(x), c = bx.getCenter(new T.Vector3()), r = bx.getSize(new T.Vector3()).length() / 2 * 0.85;
      if (bx.clone().expandByScalar(rs * 0.6).containsPoint(B.clone().sub(off)) || bx.clone().expandByScalar(rs * 0.3).containsPoint(A.clone().sub(off))) continue;   // 終點在它身上（要碰它）、起點就貼著它（從它身上出發）
      const ac = A.clone().sub(off), hs = self.getSize(new T.Vector3()).multiplyScalar(0.5).subScalar(0.003).max(new T.Vector3()), hit = new T.Ray(ac, dir).intersectBox(bx.clone().expandByVector(hs), new T.Vector3());
      if (!hit || hit.distanceTo(ac) >= len) continue;   // 用「自己的半個大小」加厚對方的外框跟直線比：只是放在它上面、擦邊而過的不算擋路
      const t = clamp(c.clone().sub(ac).dot(dir), 0, len), q = ac.clone().addScaledVector(dir, t), need = r + rs + 0.01; if (t <= 0 || t >= len) continue;
      let perp = q.clone().sub(c); perp.addScaledVector(dir, -perp.dot(dir)); if (perp.length() < 1e-5) { perp = new T.Vector3().crossVectors(dir, new T.Vector3(0, 1, 0)); if (perp.length() < 1e-5) perp.set(1, 0, 0); }
      perp.normalize(); vias.push({ t, p: c.clone().addScaledVector(perp, need).add(off) }); }
    return vias.sort((x, y) => x.t - y.t).map(v => par.worldToLocal(v.p)); }
  /* 後面（含這一段）還有 set 要切換這個電路裡的開關：現在沒電流是還沒按下去，不是錯 */
  _switchLater() { const C = this._csol; if (!C) return false; const ids = [...C.L.comps].filter(([, c]) => c.type === 'S').map(([id]) => id); if (!ids.length) return false;
    const rest = this.beats.slice(Math.max(0, this.bi)).flatMap(b => b.do || []); return rest.some(a => a && a.set != null && ids.includes(String(a.set))); }
  /* 某條導線（through 順序）上的電流：+ 是順著 through 流，0 是沒有電流；不能解就回 null（照模型寫的） */
  _wireCurrent(w) { const C = this._csol; if (!C) return null; let best = null; for (const [g, I] of C.cur) if (g.w === w && (best == null || Math.abs(I) > Math.abs(best))) best = I; return best == null ? null : { I: Math.abs(best) < 1e-9 * Math.max(1, C.maxI) ? 0 : best, rel: Math.abs(best) / C.maxI }; }
  /* 齒輪咬合由引擎算：中心距、相位（齒對齒縫）、轉速比。角度一律用「從上往下看逆時針」α＝atan2(−z, x)，齒輪 rotation.y＝θ 時第 k 齒在 α＝θ＋2πk/z。
     外咬合（B 在 A 的 β 方向）：θB＝β＋π−π/zB−(zA/zB)(θA−β)；內咬合（行星 P 在齒圈 R 裡的 β 方向）：θP＝β−π/zP＋(zR/zP)(θR−β)。
     行星齒輪：行星架轉角 ψ＝(zS·θS＋zR·θR)/(zS＋zR)（Willis），行星中心 β＝β0＋ψ，上面兩式用當下的 β 就自動包含公轉。
     沒寫 mesh、但節圓剛好相切（外切 rA＋rB、內切 rR−rP，誤差小於 0.6 個模數）的齒輪，照齒輪的定義就是咬合，自動補上 */
  _driveGears() {
    const gs = [...this.objs.values()].filter(o => o._gearG && this.objs.get(o.fk) === o); if (!gs.length) return; const done = new Set();
    const info = (o) => { const g = o._gearG, u = g.userData.gear, sc = g.getWorldScale(new T.Vector3()).x; return { z: u.z, r: u.r * sc, m: u.m * sc, th: u.th * sc, int: !!u.internal }; };
    const ctr = (o) => o._gearG.getWorldPosition(new T.Vector3()), axis = (o) => new T.Vector3(0, 1, 0).transformDirection(o._gearG.matrixWorld);
    const ang = (o) => (o._gang || 0) + (o._gph || 0);
    for (const o of gs) { if (o._meshInf || !o._ready) continue; o._meshInf = true; const s = o.spec || {}; if (s.mesh != null) continue; o.root.updateMatrixWorld(true);
      const io = info(o), Po = ctr(o), n = axis(o), lead = [];
      for (const p of gs) { if (p === o || !p._ready || p.zone !== o.zone) continue; const ip = info(p); if (Math.abs(ip.m - io.m) > 1e-5 || Math.abs(n.dot(axis(p))) < 0.99) continue;
        const d = ctr(p).sub(Po), al = d.dot(n); if (Math.abs(al) > Math.max(io.th, ip.th)) continue; const rad = d.addScaledVector(n, -al).length();
        const want = io.int || ip.int ? Math.abs(io.r - ip.r) : io.r + ip.r; if (io.int || Math.abs(rad - want) > 0.6 * io.m) continue;
        if (ip.int || (p._gearSeq || 0) < (o._gearSeq || 0)) lead.push(p); }
      if (lead.length) { lead.sort((a, b) => info(a).int - info(b).int); s.mesh = lead.length === 1 ? lead[0].id : lead.map(p => p.id); o._meshAuto = true; } }
    const run = (o, depth = 0) => { if (done.has(o) || depth > 12) return; done.add(o); const s = o.spec || {};
      const ms = s.mesh == null ? [] : [].concat(s.mesh).map(id => this._get(id, o.zone && o.zone.name)).filter(A => A && A !== o && A._gearG && A.pose);
      const iB = info(o), A = iB.int ? null : ms.find(x => !info(x).int), R = iB.int ? null : ms.find(x => info(x).int), H = A || R;
      if (H && o.pose) { ms.forEach(x => run(x, depth + 1));
        o.root.quaternion.copy(H.root.quaternion); o.pose.quaternion.copy(H.pose.quaternion); o.root.updateMatrixWorld(true); H.root.updateMatrixWorld(true);
        const iH = info(H), PH = ctr(H), par = H.pose.matrixWorld, inv = new T.Matrix4().copy(par).invert();
        if (o._beta0 == null) { let u = s.side ? dirVec(s.side) : null; if (!u) { u = ctr(o).sub(PH); if (u.length() < 1e-5) u = new T.Vector3(1, 0, 0); }
          const ul = u.clone().transformDirection(inv); o._beta0 = Math.atan2(-ul.z, ul.x); }
        let psi = 0; if (A && R) { const iR = info(R); psi = (iH.z * (A._gang || 0) + iR.z * (R._gang || 0)) / (iH.z + iR.z); }
        const beta = o._beta0 + psi, dist = A ? iH.r + iB.r : iH.r - iB.r;
        const u = new T.Vector3(Math.cos(beta), 0, -Math.sin(beta)).transformDirection(par);
        const tgt = PH.clone().addScaledVector(u, dist), d = tgt.sub(ctr(o));
        if (o.root.parent) { const ip = new T.Matrix4().copy(o.root.parent.matrixWorld).invert(); o.root.position.copy(o.root.position.clone().applyMatrix4(o.root.parent.matrixWorld).add(d).applyMatrix4(ip)); } else o.root.position.add(d);
        o._gang = A ? beta + Math.PI - Math.PI / iB.z - (iH.z / iB.z) * (ang(A) - beta) : beta - Math.PI / iB.z + (iH.z / iB.z) * (ang(R) - beta); o._gph = 0;
        if (A && R && R._gph == null) { const iR = info(R); R._gph = beta + (iB.z / iR.z) * (o._gang - beta + Math.PI / iB.z) - (R._gang || 0); R._gearG.rotation.y = ang(R); }
        o.support = H.support; }
      o._gearG.rotation.y = ang(o); };
    for (const o of gs) if (!info(o).int) run(o); for (const o of gs) run(o);
  }
  /* 兩個物件「可以碰在一起」只有模型寫明的關係：放在上面（on、被引擎放上去的支撐）、at 它的部位、裝在裡面 in、是它的零件 part（同一個組合）、
     齒輪咬合 mesh、同一排複製品、同一張圖的圖層。其餘任何實心物件，任何時刻都不可相交（不分科目、不看大小） */
  _related(o, p) {
    const r = (a, b) => { const s = a.spec || {}; if (a.support && !a.support.ground && a.support.id === b.id) return true;
      if (s.on === b.id || (s.in != null && [].concat(s.in).map(String).includes(b.id)) || String(s.part) === b.id || (s.mesh != null && [].concat(s.mesh).map(String).includes(b.id)) || a.layerOf === b.id) return true;
      return typeof s.at === 'string' && s.at.split('.')[0] === b.id; };
    if (r(o, p) || r(p, o)) return true;
    if (o.spec && o.spec._grp && p.spec && p.spec._grp === o.spec._grp) return true;
    const top = (x) => { for (let k = 0; k < 8 && x && x.spec && x.spec.part != null; k++) { const y = this._get(x.spec.part, x.zone && x.zone.name); if (!y || y === x) break; x = y; } return x; };
    return !!((o.spec && o.spec.part != null) || (p.spec && p.spec.part != null)) && top(o) === top(p);
  }
  /* 明寫的關係：in 的外殼看得透（裡面的東西被擋住時變半透明）、part／in 跟著主體動 */
  _bindRels() { for (const o of this.objs.values()) { const s = o.spec; if (!s || (s.in == null && s.part == null) || o.liquid) continue; const zn = o.zone && o.zone.name;
      /* in 可以寫好幾個容器（血液從心房流進心室：in:["la","lv"]）：第一個是跟著動的主體，每個容器都看得透 */
      const hs = (s.part != null ? [s.part] : [].concat(s.in)).map(id => this._get(id, zn)).filter(h => h && h !== o); if (!hs.length) continue; o._att = hs[0];
      if (s.in != null && s.part == null) for (const h of hs) { h._emb = h._emb || new Set(); h._emb.add(o); } } }
  _boxFast(o) { const b = new T.Box3(); o.root.traverse(x => { if (x.isMesh && x.visible !== false && x.geometry) { if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); b.union(x.geometry.boundingBox.clone().applyMatrix4(x.matrixWorld)); } }); return b; }
  /* 不穿模是每一格都成立的規則，不是只在建立時檢查一次：
     任何實心物件只要這一格有變（被移動、轉動、自轉、繞行、物理、改參數重建、剛出現），就跟其他實心物件比一次。
     - 是動作把它帶進別人裡面（上一格還沒撞到）：退回上一格的位置，停在碰到的地方，並回報模型（會穿過）
     - 剛出現、剛擺放、形狀剛變：照放置規則推開 */
  _guardSolids() {
    this._bindRels();
    const ok = (x) => SOLID.has(x.kind) && !x.board && !x.dead && !x._hidden && !x.deferred && x.root.visible && x.opacity > 0.05 && this.objs.get(x.fk) === x;
    const list = [...this.objs.values()].filter(ok);
    const K = (o) => o.root.matrixWorld.elements.join(',') + '|' + (o._gv || 0) + '|' + (o._gang || 0).toFixed(5);
    for (const o of list) { o.root.updateMatrixWorld(true); const key = K(o);
      const was = o._gk; if (was === key) continue; o._gk = key;
      const fresh = !was || o._placed || o._gvSeen !== (o._gv || 0); o._placed = false; o._gvSeen = o._gv || 0;
      const hitNow = () => { o.root.updateMatrixWorld(true); const b = this._boxFast(o).expandByScalar(-0.002); if (b.isEmpty()) return null;
        for (const p of list) { if (p === o || p.zone !== o.zone || this._related(o, p)) continue; if (this._boxFast(p).intersectsBox(b) && this._solidHit(p, o, b)) return p; } return null; };
      const save = () => { o._safe = { p: o.root.position.clone(), q: o.root.quaternion.clone(), s: o.root.scale.clone(), ang: o._gang }; o._gk = K(o); };
      if (!fresh && o._safe) {
        /* 動作：從上一格安全的位置一小步一小步掃到現在的位置（不只看終點，快速移動也不會一步跳過牆） */
        const S = o._safe, P = o.root.position.clone(), Q = o.root.quaternion.clone(), Sc = o.root.scale.clone(), sz = this._boxFast(o).getSize(new T.Vector3());
        const minD = Math.max(0.004, Math.min(sz.x, sz.y, sz.z)), n = Math.min(24, Math.max(1, Math.ceil(P.distanceTo(S.p) / (0.33 * minD)), Math.ceil(S.q.angleTo(Q) / (12 * DEG))));
        let hit = null, i = 1; for (; i <= n; i++) { const f = i / n; o.root.position.lerpVectors(S.p, P, f); o.root.quaternion.slerpQuaternions(S.q, Q, f); o.root.scale.lerpVectors(S.s, Sc, f); hit = hitNow(); if (hit) break; save(); }
        if (!hit) continue;
        o.root.position.copy(o._safe.p); o.root.quaternion.copy(o._safe.q); o.root.scale.copy(o._safe.s); if (o._gearG && o._safe.ang != null) { o._gang = o._safe.ang; o._gearG.rotation.y = o._gang + (o._gph || 0); } o.root.updateMatrixWorld(true);
        if (hitNow()) { this._resolveOverlap(o); o.root.updateMatrixWorld(true); }   /* 上一格安全位置後來被別的東西占了（對方後出現、或被推過來）：退回去也還是相交，就照新放下的物件推開 */
        save();
        /* 目的地就在對方身上（光子打到電子、球滾到牆邊、手伸去拿杯子）：本來就是要碰到它，停在碰到的地方就是對的，不用回報 */
        if (o._mvGoal && o.root.parent && this.time <= (o._mvUntil || 0) + 0.5) { const gw = o.root.parent.localToWorld(o._mvGoal.clone()), hb = this._boxFast(hit).expandByScalar(Math.max(0.01, 0.6 * Math.max(sz.x, sz.y, sz.z))); if (hb.containsPoint(gw)) continue; }
        this._issue('「' + o.id + '」動的時候會穿過「' + hit.id + '」，已停在碰到的地方（要碰在一起請寫明關係：part／in／on／mesh，從一個容器流到另一個寫 in:["甲","乙"]；否則改路徑或位置）'); continue; }
      if (!hitNow()) { save(); continue; }
      this._resolveOverlap(o); o.root.updateMatrixWorld(true); save(); }
  }
  /* 不可穿模：新物件放下去如果跟別的實心物件重疊（又不是放在它上面），沿 x 推開。 */
  _resolveOverlap(o, beat) {
    const skip = new Set(); o._lastM = null;
    if (o.board && o.spec.hide && !o._shown) return;   // 先藏著的看板（下一頁投影片）：等它 show 的那一段再看，那時同位置的舊看板通常已收起來
    const gone = new Set(); for (const a of (beat && Array.isArray(beat.do) ? beat.do : [])) for (const k of ['hide', 'remove']) if (a && a[k] != null) for (const x of [].concat(a[k])) gone.add(String(x));
    if (o.board && o.deferred) return;   // 後面段落才出現的看板（先畫好藏著）：圖層、避讓都等它出現那一段再判斷（那一段可能會把同位置的舊看板收起來，是換一張不是圖層）
    if (o.board && this.set && this.set.ground != null && !o.layerOf) { const gy = this.set.ground, b = this._box(o); if (b.min.y < gy + 0.02) { o.root.position.y += gy + 0.02 - b.min.y; o.root.updateMatrixWorld(true); } }   // 看板不鑽到地板下（模型把中心寫在地面或負的 y：下半截埋進地板、鏡面地板映出倒過來的字）；抬上來之後撞到別的看板，下面 _boardGap 會挪開
    if (o.board && this._boardLayer(o, gone)) return;
    if (o.board) this._boardGap(o, beat);   // 後面段落才出現的看板，等它出現時再看（那一段可能會把舊看板收起來）
    for (let k = 0; k < 12; k++) {
      const b = this._box(o).expandByScalar(-0.002); let hit = null;
      /* 坐在別人頂面上、只是陷進去一點（桌子被抬到地面上，原本放在桌面高度的東西就陷進桌子）：抬到頂面上，不當成嵌在裡面。
         用外框判斷：底部低於對方頂面、但陷進去不到自己高度的 45%，而且整個腳印都在對方頂面範圍裡（碗裡的茶筅陷得深，不算） */
      if (!o.board && !o.free && !o.spec.float) { let sit = null; for (const p of this.objs.values()) { if (p === o || skip.has(p) || p.board || p.free || p._hidden || p.deferred || p.zone !== o.zone || !SOLID.has(p.kind) || (p.spec && (p.spec.hollow || p.spec.mat === 'glass' || p.spec.mat === 'water')) || (p.spec && p.spec.hide && p.opacity < 0.05)) continue;
          const hb = this._box(p), pen = hb.max.y - b.min.y, hh = b.max.y - b.min.y;
          if (pen > 0.001 && pen < 0.45 * hh && b.min.y > hb.min.y && b.min.x >= hb.min.x - 0.002 && b.max.x <= hb.max.x + 0.002 && b.min.z >= hb.min.z - 0.002 && b.max.z <= hb.max.z + 0.002) { sit = { p, pen }; break; } }
        if (sit) { o.root.position.y += sit.pen + 0.003; o.root.updateMatrixWorld(true); if (k === 0) this._issue('「' + o.id + '」陷進「' + sit.p.id + '」，已放到它上面'); continue; } }
      for (const p of this.objs.values()) { if (p === o || skip.has(p) || gone.has(p.id) || p._hidden || p.deferred || p.layerOf === o.id || o.layerOf === p.id || p.zone !== o.zone || !SOLID.has(p.kind) || (p.spec && p.spec.hide && p.opacity < 0.05) || this._related(o, p)) continue; if (this._box(p).intersectsBox(b) && this._solidHit(p, o, b)) { hit = p; break; } }
      if (!hit) return; const hb = this._box(hit);
      /* 不再用大小、同軸、整個包住去猜「是不是故意嵌進去的」（猜錯就讓兩個齒輪疊在一起）。
         可以碰在一起的只有模型寫明的關係（on／at／in／part／mesh，見 _related，已在上面排除）；其他任何實心物件相交都推開 */
      const inFoot = (u, w) => u.min.x >= w.min.x - 0.002 && u.max.x <= w.max.x + 0.002 && u.min.z >= w.min.z - 0.002 && u.max.z <= w.max.z + 0.002;
      const sameFloor = Math.abs(b.min.y - hb.min.y) < 0.006 && !inFoot(b, hb);   // 站在同一個平面上（桌上的兩個齒輪）：往旁邊推，不疊上去
      // 最小穿透方向：往旁邊（±x、±z）或往上疊（不往下：地板以下沒有空間）。例：底座上的斜面只陷進去幾公分 → 往上墊高，不是被推到旁邊
      const opts = [['x', hb.max.x - b.min.x], ['x', -(b.max.x - hb.min.x)], ['z', hb.max.z - b.min.z], ['z', -(b.max.z - hb.min.z)], ['y', hb.max.y - b.min.y]];
      if (o.free || o.spec.float || sameFloor) opts.pop();   // 懸空、自由的東西不墊高；站在同一平面上的往旁邊推，不疊上去
      /* 不只看這一個相交的：沿每個方向一路走到「跟誰都不相交」為止，選總距離最短的方向。
         只推開眼前這一個，會在兩個相鄰物件之間來回彈（夾在源極和閘極中間的電洞），最後停在原地還是相交 */
      const firstHit = (bb) => { for (const p of this.objs.values()) { if (p === o || skip.has(p) || gone.has(p.id) || p._hidden || p.deferred || p.layerOf === o.id || o.layerOf === p.id || p.zone !== o.zone || !SOLID.has(p.kind) || (p.spec && p.spec.hide && p.opacity < 0.05) || this._related(o, p)) continue; if (this._box(p).intersectsBox(bb) && this._solidHit(p, o, bb)) return p; } return null; };
      const P0 = o.root.position.clone(); let best = null;
      for (const [ax, d0] of opts) { const sg = Math.sign(d0) || 1, pad = ax === 'y' ? 0.001 : 0.01; let tot = d0 + sg * pad, okp = false;
        for (let s = 0; s < 10; s++) { o.root.position.copy(P0); o.root.position[ax] += tot; o.root.updateMatrixWorld(true); const bb = this._box(o).expandByScalar(-0.002), h2 = firstHit(bb); if (!h2) { okp = true; break; }
          const hb2 = this._box(h2); tot += sg > 0 ? (hb2.max[ax] - bb.min[ax]) + pad : -((bb.max[ax] - hb2.min[ax]) + pad); }
        if (okp && (!best || Math.abs(tot) < Math.abs(best[1]))) best = [ax, tot]; }
      o.root.position.copy(P0);
      if (!best) { best = opts[0]; for (const q of opts) if (Math.abs(q[1]) < Math.abs(best[1])) best = q; best = [best[0], best[1] + Math.sign(best[1]) * (best[0] === 'y' ? 0.001 : 0.01)]; }
      o.root.position[best[0]] += best[1]; o.root.updateMatrixWorld(true);
      if (k === 0) this._issue('「' + o.id + '」和「' + hit.id + '」重疊，已自動' + (best[0] === 'y' ? '疊到上面' : '推開（如果本來就是一起的：是零件就在零件那個寫 part:"主體id"，裝在裡面就在裡面那個寫 in:"容器id"）'));
    }
  }
  /* 看板跟看板：兩張只差幾公分前後、上下左右又疊在一起，從鏡頭看就是字疊字。沿看板平面（上下或左右）挪開，不是往前推 */
  /* 同一個位置、差不多大的看板疊在一起（天空、星星、地面分開畫）：模型是在畫同一張圖的圖層，不是放錯位置。
     後來的看板變成透明圖層（沒有板子、沒有底色）貼在前一張的正前方，跟著它動 */
  _buildBoard(s, extra) { const dk = this.inkMode === 'light', bs = s.style, r = this.safeRect('center', true), el = this.renderer && this.renderer.domElement, ar = el && el.clientHeight ? el.clientWidth / el.clientHeight : 1.6, tgtA = Math.max(1.2, Math.min(3.2, (r.x1 - r.x0) / Math.max(0.1, r.y1 - r.y0) * ar * 0.9)); const plots = {}; for (const o of this.objs.values()) { const sp = o.board && o.spec; if (!sp || !Array.isArray(sp.items)) continue; const sz = Array.isArray(sp.size) ? sp.size.map(Number) : [0.8, 0.5]; for (const it of sp.items) if (it && it.t === 'plot' && it.id != null) plots[String(it.id)] = { it, hu: 100 * sz[1] / sz[0] }; }   // 圖層上的點、線可以畫在底圖的函數圖上（資料座標）
    return buildBoard(Object.assign({ tgtA, plots }, s, { style: dk ? (!bs || /^(white|paper|frost)$/.test(bs) ? 'smoke' : bs) : (bs || 'white') }, extra || {}), this.accent); }
  /* 看板改回不裁切的原尺寸（當圖層的底圖時，座標要跟上面的圖層一致） */
  _uncrop(o) { if (!o || !o.board || !o.board.crop) return; const old = o.board, B = this._buildBoard(o.spec, { nocrop: true }); const y0 = old.root.parent; y0 && y0.remove(old.root); o.mats = o.mats.filter(m => !old.mats.includes(m)); B.mats.forEach(m => o.mats.push(m)); for (const k of ['stepTo', 'reveal', 'hl', 'time', 'flow']) B[k] = old[k]; o.board = B; o.root.add(B.root); o.half = new T.Vector3(B.w / 2, B.h / 2, 0.01); o.cy = B.h / 2; this._setOpacity(o, o.opacity); }
  _boardLayer(o, gone) {
    if (o.layerOf) return true;
    if (o.spec && o.spec.hide && !o._shown) return false;   // 先藏著、之後才 show 的看板：等它出現那一段再判斷（那時舊看板可能已收起來，是換一張，不是圖層）
    /* 用模型寫的板子大小比（不是裁切後的實際大小）：同一張圖的圖層本來就寫成一樣大 */
    /* 位置也用模型寫的 at（看板底邊中央）：裁到內容、或內容太多自動長高後，實際外框的中心會偏，同一張圖的圖層就對不上 */
    const R = (x) => { const sz = Array.isArray(x.spec && x.spec.size) ? x.spec.size.map(Number) : [0.8, 0.5], w = sz[0] || 0.8, h = sz[1] || 0.5, at = x.spec && Array.isArray(x.spec.at) && x.spec.at.length === 3 && x.spec.at.every(isNum) ? x.spec.at : null;
      const c = at ? new T.Vector3(at[0], at[1] + h / 2, at[2]).add(x.zone && x.zone.origin ? x.zone.origin : new T.Vector3()) : this._box(x).getCenter(new T.Vector3()); return { x0: c.x - w / 2, x1: c.x + w / 2, y0: c.y - h / 2, y1: c.y + h / 2, a: w * h, z: c.z }; };
    const r0 = R(o); if (!(r0.a > 0)) return false; const order = [...this.objs.values()], mine = order.indexOf(o);
    for (const p of this.objs.values()) { if (order.indexOf(p) > mine) continue;   // 圖層一定疊在先畫的那張上面（後來的不會變成底圖）
      if (p === o || !p.board || p.zone !== o.zone || p.layerOf === o.id || p.dead || p._hidden || p.deferred || (gone && gone.has(p.id)) || (p.spec && p.spec.hide && !p._shown && p.opacity < 0.05)) continue;
      const rq = R(p), ix = Math.min(r0.x1, rq.x1) - Math.max(r0.x0, rq.x0), iy = Math.min(r0.y1, rq.y1) - Math.max(r0.y0, rq.y0);
      if (ix <= 0 || iy <= 0 || ix * iy < 0.6 * Math.min(r0.a, rq.a) || r0.a / rq.a < 0.6 || r0.a / rq.a > 1.67) continue;   // 大小也要差不多（小卡片放在大看板前面是另一回事）
      if (Math.abs(r0.z - rq.z) > 0.15 || Math.abs(o.root.rotation.y - p.root.rotation.y) > 0.2) continue;
      const base = p.layerOf ? this._get(p.layerOf) || p : p;
      /* 新看板的字和舊看板的字擠在同一個位置：這是「換一張」（模型想取代舊的），不是疊上去的圖層 → 舊的那組收起來 */
      const fam0 = [base, ...[...this.objs.values()].filter(x => x.layerOf === base.id)]; if (fam0.some(x => x.board && x.root.visible && x.opacity > 0.05 && boardClash(o.board, x.board))) { if (gone && gone.size && !gone.has(String(base.id))) continue;   /* 這一段模型自己寫了要收哪幾張、卻沒收這張：它是要留著的 → 不當成換一張，也不當圖層（字會疊），交給看板避讓挪到旁邊 */
        for (const x of fam0) { x._hidden = true; const v0 = x.opacity; this.tween(0, 0.6, q => this._setOpacity(x, v0 * (1 - q)), 'inout'); this._unlabel(x.id); if (gone) gone.add(String(x.id)); } continue; }
      const n = [...this.objs.values()].filter(x => x.layerOf === base.id).length + 1;
      this._uncrop(base); if (o.board.crop) { const old = o.board, B = this._buildBoard(o.spec, { nocrop: true }); old.root.parent && old.root.parent.remove(old.root); o.mats = o.mats.filter(m => !old.mats.includes(m)); B.mats.forEach(m => o.mats.push(m)); for (const k of ['stepTo', 'reveal', 'hl', 'time']) B[k] = old[k]; o.board = B; o.root.add(B.root); o.half = new T.Vector3(B.w / 2, B.h / 2, 0.01); o.cy = B.h / 2; this._setOpacity(o, o.opacity); }   // 圖層要跟底圖一樣大：不裁切
      o.layerOf = base.id; o._att = base; o.board.layer = true; o.board.dirty = true; if (o.board.root.children[0]) o.board.root.children[0].visible = false;
      /* 透明圖層的空白處不可寫入深度：否則先畫到它時，會把後面的底圖整塊擋掉（只剩露在圖層外面的一條） */
      o.board.face.depthWrite = false; if (o.board.root.children[1]) o.board.root.children[1].renderOrder = 2 + n;
      /* 同一張圖：上層的導線可以接底圖上的符號；兩層的上緣對齊（看板座標從上緣量起） */
      base.board._lay = 0; o.board._lay = n; const fam = [base, ...[...this.objs.values()].filter(x => x.layerOf === base.id), o]; for (const x of fam) { x.board.peers = fam.filter(y => y !== x).map(y => y.board); x.board.dirty = true; x.board._wErr = 0; x.board.err = null; }
      o.root.position.copy(base.root.position); o.root.rotation.copy(base.root.rotation); const nrm = new T.Vector3(0, 0, 1).applyEuler(base.root.rotation); o.root.position.addScaledVector(nrm, 0.012 + 0.004 * n);
      o.root.position.addScaledVector(new T.Vector3(0, 1, 0).applyEuler(base.root.rotation), (base.board.h - o.board.h) * (base.root.scale.y || 1)); o.root.updateMatrixWorld(true); o._lastM = null;
      return true; }
    return false;
  }
  /* 一起看的幾張看板（比較、對照）：看板裁到內容後變矮，原本的間距就變成大片空白，鏡頭只好拉遠、字變小 → 沿排列方向靠攏到只留一點縫 */
  _packBoards(bs) {
    if (bs.length < 2) return;
    if (bs.length <= 3 && this._rowBoards(bs)) return; const B = bs.map(o => ({ o, b: this._box(o) })), sp = (a) => Math.max(...B.map(x => x.b.getCenter(new T.Vector3())[a])) - Math.min(...B.map(x => x.b.getCenter(new T.Vector3())[a]));
    const ax = sp('y') >= sp('x') ? 'y' : 'x'; B.sort((p, q) => p.b.min[ax] - q.b.min[ax]); let shift = 0;
    for (let i = 1; i < B.length; i++) { const gap = B[i].b.min[ax] - B[i - 1].b.max[ax] - shift; if (gap > 0.14) shift += gap - 0.08; if (shift <= 1e-3) continue;
      const o = B[i].o, fam = [o, ...[...this.objs.values()].filter(x => x.layerOf === o.id)], d = shift;
      for (const x of fam) { const p0 = x.root.position.clone(); this.tween(0, 0.7, q => { x.root.position.copy(p0); x.root.position[ax] -= d * q; x._lastM = null; }, 'inout'); } }
  }
  /* 一起看的看板上下疊成一長條（畫面是寬的）：每張都被縮得很小。改成左右並排會大很多時，引擎把它們排成一排
     （中心不動、跟畫面平行、間距一致）；排的位置會撞到別的看板就整排往鏡頭前移一點，後面那些由前景遮擋規則淡掉 */
  _rowBoards(bs) {
    const f = this.camera.getWorldDirection(new T.Vector3()), r = new T.Vector3(-f.z, 0, f.x); if (r.lengthSq() < 1e-6) return false; r.normalize(); const fw = new T.Vector3(f.x, 0, f.z).normalize();
    const I = bs.map(o => { const b = this._box(o), c = b.getCenter(new T.Vector3()), sz = b.getSize(new T.Vector3()); return { o, c, w: Math.abs(sz.x * r.x) + Math.abs(sz.z * r.z), h: sz.y }; });
    const el = this.renderer && this.renderer.domElement, S = this.safeRect('center', true), Ar = el && el.clientHeight ? (S.x1 - S.x0) * el.clientWidth / ((S.y1 - S.y0) * el.clientHeight) : 2;
    const gap = 0.1, wR = I.reduce((a, x) => a + x.w, 0) + gap * (I.length - 1), hR = Math.max(...I.map(x => x.h));
    const cx = I.reduce((a, x) => a + x.c.dot(r), 0) / I.length, lo = Math.min(...I.map(x => x.c.dot(r) - x.w / 2)), hi = Math.max(...I.map(x => x.c.dot(r) + x.w / 2)), top = Math.max(...I.map(x => x.c.y + x.h / 2)), bot = Math.min(...I.map(x => x.c.y - x.h / 2));
    const sNow = Math.min(Ar / Math.max(1e-6, hi - lo), 1 / Math.max(1e-6, top - bot)), sRow = Math.min(Ar / wR, 1 / hR); if (sRow < sNow * 1.25) return false;
    I.forEach((x, k) => x.k = k); I.sort((a, b) => Math.abs(a.c.dot(r) - b.c.dot(r)) > 0.3 ? a.c.dot(r) - b.c.dot(r) : a.k - b.k); const cy = I.reduce((a, x) => a + x.c.y, 0) / I.length, cd = I.reduce((a, x) => a + x.c.dot(fw), 0) / I.length; let x0 = cx - wR / 2;   // 原本就左右分開的照左右；疊在一起的照模型寫的順序（先講的放左邊）
    const want = I.map(x => { const along = x0 + x.w / 2; x0 += x.w + gap; return { x, p: r.clone().multiplyScalar(along).addScaledVector(fw, cd).add(new T.Vector3(0, Math.max(cy, (this.set && this.set.ground || 0) + x.h / 2 + 0.02), 0)) }; });
    const mine = new Set(bs), fam = (o) => [o, ...[...this.objs.values()].filter(x => x.layerOf === o.id)];
    const hitOther = (dz) => want.some(({ x, p }) => [...this.objs.values()].some(q => q.board && !mine.has(q) && !q.layerOf && q.root.visible && q.opacity > 0.05 && !q._hidden && (() => { const b = this._box(q), c = p.clone().addScaledVector(fw, -dz); return Math.abs(b.getCenter(new T.Vector3()).dot(r) - c.dot(r)) * 2 < (Math.abs(b.getSize(new T.Vector3()).x * r.x) + Math.abs(b.getSize(new T.Vector3()).z * r.z)) + x.w && Math.abs(b.getCenter(new T.Vector3()).y - c.y) * 2 < b.getSize(new T.Vector3()).y + x.h && Math.abs(b.getCenter(new T.Vector3()).dot(fw) - c.dot(fw)) < 0.3; })()));
    let dz = 0; while (dz < 1.5 && hitOther(dz)) dz += 0.3;
    for (const { x, p } of want) { const d = p.clone().addScaledVector(fw, -dz).sub(x.c); const B0 = x.o, p0 = B0.root.position.clone(), ly = fam(B0).filter(o => o !== B0); this.tween(0, 0.8, q => { const pv = B0.root.position.clone(); B0.root.position.copy(p0).addScaledVector(d, q); B0._lastM = null; const dd = B0.root.position.clone().sub(pv); for (const o of ly) { o.root.position.add(dd); o._lastM = null; } }, 'inout'); }   // 圖層跟著底圖挪同樣的量（疊加，不蓋掉圖層自己正在做的 move）
    return true;
  }
  _boardGap(o, beat) {
    const gone = new Set(); for (const a of (beat && Array.isArray(beat.do) ? beat.do : [])) for (const k of ['hide', 'remove']) if (a && a[k] != null) for (const x of [].concat(a[k])) gone.add(String(x));   // 同一段會收起來的舊看板不算
    if (this._boardLayer(o, gone)) return;
    const others = [...this.objs.values()].filter(p => p !== o && p.board && p.zone === o.zone && !p.layerOf && p.layerOf !== o.id && !gone.has(p.id) && !p._hidden && !p.deferred && !(p.spec && p.spec.hide && p.opacity < 0.05)).map(p => ({ p, q: this._box(p) }));
    const b0 = this._box(o), gy = this.set && this.set.ground != null ? this.set.ground : 0;
    const clash = (b) => others.find(({ q }) => Math.min(b.max.x, q.max.x) - Math.max(b.min.x, q.min.x) > 0.02 && Math.min(b.max.y, q.max.y) - Math.max(b.min.y, q.min.y) > 0.02 && Math.min(b.max.z, q.max.z) - Math.max(b.min.z, q.min.z) > -0.35);
    const first = clash(b0); if (!first) return;
    /* 候選位置：貼在每一張別的看板的左、右、上、下（不鑽到地下），挑離原位最近、而且跟所有看板都不疊的 */
    const cand = [];
    for (const { q } of others) { cand.push([q.max.x + 0.05 - b0.min.x, 0], [q.min.x - 0.05 - b0.max.x, 0], [0, q.max.y + 0.05 - b0.min.y], [0, q.min.y - 0.05 - b0.max.y]); }
    let best = null;
    for (const [dx, dy] of cand) { if (b0.min.y + dy < gy - 1e-3) continue; const b = b0.clone().translate(new T.Vector3(dx, dy, 0)); if (clash(b)) continue; const d = Math.hypot(dx, dy * 1.2); if (!best || d < best.d) best = { dx, dy, d }; }
    if (!best) return; o.root.position.x += best.dx; o.root.position.y += best.dy; o.root.updateMatrixWorld(true);
    this._issue('看板「' + o.id + '」和「' + first.p.id + '」疊在一起，已自動挪開');
  }
  /* 外框相交之後再看真正的形狀：圓環（軌道）中間是空的，東西在環內或穿過環心不算撞；空心或玻璃容器把東西整個裝在裡面也不算 */
  _solidHit(p, o, b) {
    for (const [A, Bo, bb] of [[p, o, b], [o, p, this._box(p)]]) {
      if (A.ring) { const inv = new T.Matrix4().copy(A.ring.m.matrixWorld).invert(), bl = bb.clone().applyMatrix4(inv), c = bl.getCenter(new T.Vector3()), sz = bl.getSize(new T.Vector3()); const rad = Math.hypot(c.x, c.y), rr = Math.max(sz.x, sz.y) / 2; if (Math.abs(rad - A.ring.r) > A.ring.t + rr || Math.abs(c.z) > A.ring.t + sz.z / 2) return false; }
      const hollow = A.spec && (A.spec.hollow || A.spec.mat === 'glass' || A.spec.mat === 'water'); if (hollow && this._box(A).expandByScalar(0.003).containsBox(bb)) return false;   // 放在玻璃容器裡（剛好貼著底面也算）；兩個方向判斷要一致
    }
    /* 外框重疊不代表真的撞在一起（茶筅伸進碗裡、球在杯中、手放在門把上）：在兩個外框重疊的區域取點，
       同時落在兩個物體「實體裡面」的點才算真的穿進去 */
    const ib = this._box(p).intersect(b.clone()); if (ib.isEmpty()) return false;
    p.root.updateMatrixWorld(true); o.root.updateMatrixWorld(true); const mp = [], mo = []; p.root.traverse(x => { if (x.isMesh && x.visible !== false) mp.push(x); }); o.root.traverse(x => { if (x.isMesh && x.visible !== false) mo.push(x); });
    if (!mp.length || !mo.length) return true;
    const sides = []; for (const m of [...mp, ...mo]) for (const mt of (Array.isArray(m.material) ? m.material : [m.material])) if (mt) { sides.push([mt, mt.side]); mt.side = T.DoubleSide; }
    const rc = new T.Raycaster(), up = new T.Vector3(0, 1, 0), dn = new T.Vector3(0, -1, 0), q = new T.Vector3();
    /* 一個物體由好幾塊組成（齒輪＝圓盤＋一圈齒，齒有一半埋在圓盤裡）：整組一起數穿過幾次會被互相抵銷，要一塊一塊判斷 */
    const in1 = (ms, pt) => { rc.set(pt, up); const a = rc.intersectObjects(ms, false).length; if (!(a & 1)) return false; rc.set(pt, dn); return (rc.intersectObjects(ms, false).length & 1) === 1; };
    const inside = (ms, pt) => ms.length > 1 && ms.length <= 40 ? ms.some(m => in1([m], pt)) : in1(ms, pt);
    let hit = false; const N = 4;
    try { for (let i = 0; i < N && !hit; i++) for (let j = 0; j < N && !hit; j++) for (let k = 0; k < N && !hit; k++) {
      q.set(ib.min.x + (ib.max.x - ib.min.x) * (i + 0.5) / N, ib.min.y + (ib.max.y - ib.min.y) * (j + 0.5) / N, ib.min.z + (ib.max.z - ib.min.z) * (k + 0.5) / N);
      if (inside(mp, q) && inside(mo, q)) hit = true; }
      /* 細長斜放的東西（傾斜的地軸、斜插的筷子）：外框重疊區很大、實體很細，格點會全部漏掉。再拿它自己的頂點測：頂點在另一個物體裡面就是穿進去了 */
      const rod = (ms) => { const bx = new T.Box3(); for (const m of ms) if (m.geometry) { m.geometry.computeBoundingBox(); bx.union(m.geometry.boundingBox); } const d = bx.getSize(new T.Vector3()).toArray().sort((a, b) => b - a); return d[0] > 6 * Math.max(d[1], 1e-6); };   // 只有細長的桿子才這樣測（平板、三角形共用一個頂點不算穿進去）
      const ibv = this._box(p).intersect(this._box(o));   // 頂點測試用沒縮小的重疊區（頂點多半在表面上，往內挪一點再測）
      for (const [ms, other] of [[mo, mp], [mp, mo]]) { if (hit) continue;   // 任何形狀都測頂點：格點太粗，會漏掉齒輪的齒、細桿、尖角這種小體積的穿插（rod 只決定要不要再多測）
        void rod; let n = 0; for (const m of ms) { const pa = m.geometry && m.geometry.attributes.position; if (!pa) continue; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const mc = m.geometry.boundingBox.getCenter(new T.Vector3()); const st = Math.max(1, Math.floor(pa.count / 120));
        /* 頂點在表面上，要往「實體裡面」挪一點再測：沿法線反方向挪 0.3mm（換成本地單位）。
           不能往外框中心挪：齒圈、墊圈這種環狀的中心是空的，內齒尖往中心挪就跑進行星輪裡，誤判成穿插 */
        const nm = m.geometry.attributes.normal, ws = m.getWorldScale(new T.Vector3()), eps = 0.0003 / Math.max(1e-6, Math.max(ws.x, ws.y, ws.z)), nv = new T.Vector3();
        for (let i = 0; i < pa.count && !hit && n < 240; i += st, n++) { q.fromBufferAttribute(pa, i); if (nm) q.addScaledVector(nv.fromBufferAttribute(nm, i), -eps); else q.lerp(mc, 0.03); q.applyMatrix4(m.matrixWorld); if (ibv.containsPoint(q) && inside(other, q)) hit = true; } } } }
    finally { for (const [mt, sd] of sides) mt.side = sd; }
    return hit;
  }
  _setOpacity(o, v) {
    o.opacity = v; const eff = v * (o.fadeIn == null ? 1 : o.fadeIn) * (o.camFade == null ? 1 : o.camFade) * (o.xray == null ? 1 : o.xray);
    o.root.visible = eff > 0.003;
    for (const m of o.mats) {
      if (m.userData.op0 == null) { m.userData.op0 = m.opacity; m.userData.tr0 = m.transparent; }
      const want = eff < 0.999 || !!m.userData.tr0 || m.userData.op0 < 1; if (m.transparent !== want && !m.transmission) { m.transparent = want; m.needsUpdate = true; }
      m.opacity = m.userData.op0 * eff; m.depthWrite = eff > 0.6 && m.userData.op0 >= 0.6;   // 本來就半透明的（玻璃、水）不寫深度，裡面的燈絲、液體才看得到
    }
  }
  _paint(o) {
    const acc = new T.Color(this.accent);
    for (const m of o.mats) {
      if (!m.color) continue;
      if (!m.userData.c0) { m.userData.c0 = m.color.clone(); m.userData.ei0 = m.envMapIntensity == null ? 1 : m.envMapIntensity; m.userData.em0 = m.emissive ? m.emissive.clone() : null; }
      m.color.copy(m.userData.c0).lerp(acc, o.tint * 0.85).multiplyScalar(o.dim);
      if (m.envMapIntensity != null) m.envMapIntensity = m.userData.ei0 * o.dim;
      if (m.emissive && m.userData.em0) m.emissive.copy(m.userData.em0).lerp(acc, o.tint * 0.22);
    }
  }

  /* ---------------- 時間軸 ---------------- */
  tween(delay, dur, fn, ease = 'inout', owner = null, done = null, start = null) {
    const tw = { t0: this.time + delay, dur: Math.max(1e-3, dur), fn, ease: EASE[ease] || EASE.inout, owner, done, start, started: false };
    this.tweens.push(tw); return tw;
  }
  _issue(msg) { if (!this.issues.includes(msg)) { this.issues.push(msg); this.log('[檢查] ' + msg); } }

  /* 旁白時間：中文約每秒 4.3 字；英文一個字算 2 字。關鍵字出現在念到的瞬間。 */
  /* 英文字緊貼著強調括號（If I【were】you）：括號拿掉後單字會黏在一起，先補空格 */
  static spaced(say) { return String(say || '').replace(/([A-Za-z0-9.,!?'])【/g, '$1 【').replace(/】([A-Za-z0-9])/g, '】 $1'); }
  static plain(say) { return Cine.spaced(say).replace(/[【】]/g, ''); }
  static speakLen(str) { const s = String(str || ''); const en = (s.match(/[A-Za-z0-9]+/g) || []).length; return s.replace(/[A-Za-z0-9]+/g, '').replace(/[\s，。、！？：；,.!?]/g, '').length + en * 2 + (s.match(/[，。、！？：；,.!?]/g) || []).length * 0.6; }
  keyTime(beat, key) {
    if (key == null) return 0; if (isNum(key)) return key;
    const p = Cine.plain(beat.say), i = p.indexOf(String(key));
    if (i < 0) return 0; if (typeof beat._at === 'function') { const v = beat._at(i); if (isNum(v)) return v; }
    return 0.15 + Cine.speakLen(p.slice(0, i)) / (beat._cps || this.cps || 4.3);
  }
  _startBeat(i) {
    if (this.bi >= 0 && this.bi !== i && this.onBeatDone && this.beats[this.bi]) try { this.onBeatDone(this.beats[this.bi], this.bi); } catch (e) {}
    const b = this.beats[i]; this.bi = i; const t0 = this.time; b._t0 = t0;
    for (const ob of (Array.isArray(b.objs) ? b.objs : [])) if (ob && ob.append) { const o0 = this._get(ob.id, b._zone); if (o0 && o0.spec && o0.spec._fromAppend && JSON.stringify(o0.spec.items) === JSON.stringify(ob.items)) continue; this.upsert(ob, b._zone ? this._zoneOf(b._zone) : undefined); }   // 新看板寫了 append：已經照一般看板建好了，不再接一次
    for (const ob of (Array.isArray(b.objs) ? b.objs : []).flatMap(x => x && this.groups && this.groups.has(String(x.id)) ? this.groups.get(String(x.id)).map(id => ({ id })) : [x])) { const o = ob && this._get(ob.id, b._zone); if (o && o.deferred) { o.deferred = false; if (o.board && !o.spec.hide) this._resolveOverlap(o, b); if (!o.spec.hide) { const v0 = o.opacity; this.tween(0, 0.6, p => this._setOpacity(o, v0 + (1 - v0) * p), 'out', o); } } }
    if (b.layout) this.layout = b.layout;
    /* 換場景：鏡頭從目前場景飛過去（弧線、短而平順），被卸下的場景先重建 */
    const zn = b._zone || this.zone || 'A', Z = this.zones.get(zn); this.zone = zn; if (Z) this._reload(Z);
    let fly = null;
    if (this.camZone != null && this.camZone !== zn && Z) {
      const from = this.cam.pos.clone(), d = this.cam.look.distanceTo(Z.origin.clone().add(new T.Vector3(0, 0.1, 0)));
      const mid = from.clone().lerp(Z.origin.clone().add(new T.Vector3(0, from.y, from.z - this.cam.look.z)), 0.5); mid.y += Math.max(0.25, d * 0.18);
      fly = { dur: clamp(0.9 + d * 0.22 / (this.set.scale || 1), 1.2, 2.8), via: [mid] };
    }
    this.camZone = zn; this._unloadFar(new Set([zn, ...this.beats.slice(i + 1, i + 4).map(x => x && x._zone).filter(Boolean)]));
    if (fly) { const c0 = b.cam ? (Array.isArray(b.cam) ? b.cam[0] : b.cam) : null;
      if (!c0 || c0.at != null) this.camTo({ look: [...this.objs.values()].filter(o => o.zone === Z && SOLID.has(o.kind)).map(o => o.id), dur: fly.dur, _via: fly.via });
      else { c0._via = c0.via ? null : fly.via; c0.dur = Math.max(isNum(c0.dur) ? c0.dur : 0, fly.dur); } }
    const sayDur = isNum(b._audioDur) ? b._audioDur + 0.3 : Cine.speakLen(Cine.plain(b.say)) / (b._cps || this.cps || 4.3) + 0.5;
    let end = Math.max(sayDur, isNum(b.dur) ? b.dur : 0, 1.2);
    /* 旁白講到新的重點（【】的詞），畫面卻什麼都沒變（只推鏡頭或聚光）：學生聽到「合併」「新的路」卻看不到。回報給修正回合補上圖 */
    if (i > 0 && /【[^】]+】/.test(String(b.say || '')) && !(Array.isArray(b.objs) && b.objs.length) && !(Array.isArray(b.do) ? b.do : []).some(a => a && typeof a === 'object' && Object.keys(a).some(k => VIS_ACT.has(k))))
      this._issue('第 ' + (i + 1) + ' 段講到「' + (String(b.say).match(/【([^】]+)】/) || [])[1] + '」，畫面卻沒有任何變化（沒有新圖、沒有 step／tint／label／move）：旁白講到的東西要畫出來');
    /* 這一段新出現的東西（看板、物件）一定要在畫面裡：鏡頭只看一個點（全景）時，把新東西也框進去 */
    const fresh = (Array.isArray(b.objs) ? b.objs : []).filter(x => x && x.id != null && !x.hide && !(this.groups && this.groups.has(String(x.id)))).map(x => String(x.id)).filter(id => { const o = this._get(id, b._zone); return o && (SOLID.has(o.kind) || o.board); });
    /* 看板項目寫了 k（第幾步出現）卻沒有任何一段用 step 帶出來：每進一段自動往下一步，不會整張圖一直缺一半 */
    { const stepped = new Set(); for (const bb of this.beats) for (const a of (bb && Array.isArray(bb.do) ? bb.do : [])) if (a && a.step != null) stepped.add(String(a.step));
      for (const o of this.objs.values()) { const B = o.board; if (!B || stepped.has(o.id) || o.deferred || !o.root.visible || !isFinite(B.stepTo)) continue; const ks = B.items.flatMap(itemKs).filter(k => isNum(k) && k > B.stepTo); if (ks.length) { B.stepTo = Math.min(...ks); B.dirty = true; } } }
    for (const a of (Array.isArray(b.do) ? b.do : [])) if (a && a.show != null && a.at == null && !a.delay) for (const id of [].concat(a.show).map(String)) { const o = this._get(id, b._zone); if (o && (SOLID.has(o.kind) || o.board) && !fresh.includes(id)) fresh.push(id); }
    /* 新出現的看板上面一個字都還沒有（每個項目都寫了 k，要等 step）：這一段又沒人 step 它，畫面就是一張空板子。
       先帶到第一步，空板子不會上鏡 */
    { const st = new Set(); for (const a of (Array.isArray(b.do) ? b.do : [])) if (a && a.step != null) st.add(String(a.step));
      for (const id of fresh) { const o = this._get(id, b._zone), B = o && o.board; if (!B || st.has(String(o.id)) || !isFinite(B.stepTo) || !Array.isArray(B.items) || !B.items.length) continue;
        const kk = B.items.map(it => itemKs(it).filter(isNum)); if (kk.some(ks => !ks.length || Math.min(...ks) <= B.stepTo)) continue; B.stepTo = Math.min(...kk.flat()); B.dirty = true; } }
    /* 曲線（軌道、函數圖）預設從 0 畫出來，等 grow 帶；沒有任何一段 grow 它，就在它出現時自己畫出來，不會一直看不見 */
    { const grown = new Set(); for (const bb of this.beats) for (const a of (bb && Array.isArray(bb.do) ? bb.do : [])) if (a && a.grow != null) for (const x of [].concat(a.grow)) grown.add(String(x));
      for (const o of this.objs.values()) if (o.bar && o.bar.k === 0 && !o._autoGrow && !grown.has(o.id) && !o.deferred && !(o.spec.hide && !o._shown) && !o._hidden && (!o.zone || o.zone.name === this.zone)) { o._autoGrow = true; this.tween(0.3, 1.0, p => { o.bar.k = Math.max(o.bar.k, p); }, 'out'); }   // 長條一樣：沒人 grow 就在出現時長到它的值，不會一直是扁的
      for (const o of this.objs.values()) if (o.curve && o.curve.k === 0 && !o._autoGrow && !grown.has(o.id) && !o.deferred && !(o.spec.hide && !o._shown) && !o._hidden && (!o.zone || o.zone.name === this.zone)) { o._autoGrow = true; this.tween(0.3, 1.6, p => { o.curve.k = Math.max(o.curve.k, p); }, 'inout'); } }
    /* 一開始藏著、這一段才 show 的看板：現在才看要不要當圖層或挪開（同一段收起來的舊看板不算） */
    for (const a of (Array.isArray(b.do) ? b.do : [])) if (a && a.show != null) for (const id of [].concat(a.show).map(String)) { const o = this._get(id, b._zone); if (o && o.board && o.spec.hide && !o._shown) { o._shown = true; this._resolveOverlap(o, b); } }   // 這一段一開始就 show 出來的也算新出現
    /* 這一段沒寫鏡頭、卻拿出新東西（常見：收起舊看板、換上一張新看板）：鏡頭改看「還留著的主體＋新東西」，不會一直對著已經收起來的舊看板，新看板被切掉 */
    if (!b.cam && fresh.length) { const hid = new Set(); for (const a of (Array.isArray(b.do) ? b.do : [])) if (a && a.hide != null && a.at == null && !a.delay) for (const x of [].concat(a.hide)) hid.add(String(x));
      const K = this._lastCamK, pt = K && this._isPointLook(K.look), cur = K && K.look != null && !pt ? this._lookIds(K.look).filter(id => { if (hid.has(id)) return false; const o = this._get(id, b._zone); return o && o.root.visible && o.opacity > 0.3; }) : [];
      const add = fresh.filter(id => !cur.includes(id)); if (add.length) b.cam = { look: pt ? [K.look, ...add] : cur.concat(add), layout: K && K.layout, dur: 1.2 }; }
    /* 這一段新出現的物件、看板一定要框進第一個鏡頭（學生要看得到剛拿出來的東西）；模型自己看的東西照樣在裡面 */
    if (b.cam && fresh.length) b.cam = (Array.isArray(b.cam) ? b.cam : [b.cam]).map((k, i) => { if (i !== 0 || !k || k.look == null) return k; if (this._isPointLook(k.look)) return Object.assign({}, k, { look: [k.look, ...fresh] });
      const cur = (Array.isArray(k.look) ? k.look : [k.look]); const add = fresh.filter(id => !cur.map(String).includes(id) && !this._lookIds(cur).includes(id)); return add.length ? Object.assign({}, k, { look: cur.concat(add) }) : k; });
    /* 新看板跟一個小小的實物一起看（3 公分的分子旁邊放 60 公分的看板）：鏡頭要把兩個都框進來，實物就只剩一個點。
       記下來，等實物真正的形狀載入後（素材、程式物件一開始只是佔位）由 _scaleBoards 把看板縮到配合主體的尺度 */
    { const k0 = Array.isArray(b.cam) ? b.cam[0] : b.cam; if (k0 && k0.look != null && !this._isPointLook(k0.look)) { const ids0 = this._lookIds(k0.look), S = ids0.filter(id => { const o = this._get(id, b._zone); return o && !o.board && SOLID.has(o.kind) && !o.deferred && !(o.spec && o.spec.hide); });
      if (S.length) for (const id of fresh) { const o = this._get(id, b._zone); if (o && o.board && !o.layerOf && ids0.includes(id)) { o._scaleWith = S; o._swUntil = this.time + 5; o._swBeat = b; } } } }
    if (b.cam) { const c = Array.isArray(b.cam) ? b.cam : [b.cam]; for (const k of c) { const d = this.keyTime(b, k.at) + (isNum(k.dur) ? k.dur : 1.6); end = Math.max(end, d); this._schedule(this.keyTime(b, k.at), () => this.camTo(k)); } }
    for (const a of (Array.isArray(b.do) ? b.do : [])) { if (!a || typeof a !== 'object') continue; const at = this.keyTime(b, a.at) + (+a.delay || 0); end = Math.max(end, at + (isNum(a.dur) ? a.dur : 0.6)); this._schedule(at, () => this.act(a, b)); }
    this.overlay.sub = { text: String(b.say || ''), t0, keys: this._keyTimes(b), beat: b };
    this.beatEnd = t0 + end + 0.25;
    this._speechWait = null;
    if (this.onBeat) { try { const p = this.onBeat(b, i); if (p && p.then) { this._speechWait = p; p.then(() => { if (this._speechWait === p) this._speechWait = null; }); } } catch (e) { /* 忽略 */ } }
  }
  _keyTimes(b) { const out = []; const s = String(b.say || ''); const re = /【([^】]*)】/g; let m; while ((m = re.exec(s))) out.push({ word: m[1], t: this.keyTime(b, m[1]) }); return out; }
  _schedule(at, fn) { this.tween(at, 1e-3, () => {}, 'linear', null, fn); }

  /* ---------------- 鏡頭：模型給低階參數，引擎只管平滑、水平、不穿模、取景 ----------------
     cam = { look: id | [id…] | [x,y,z], pos:[x,y,z] 或 yaw/pitch/dist（相對 look），via:[[x,y,z]…] 經過的路徑點,
             fov, focus: id | 公尺, dof:0~1 景深強度, dur, ease, drift:{yaw:度/秒, dolly:比例/秒, rise:公尺/秒}, layout, at:關鍵字 } */
  camTo(k) {
    const c = this.cam, dur = isNum(k.dur) ? Math.max(0.4, k.dur) : 1.6; if (!k._auto && !k._refit) this._lastCamK = k;
    if (k.layout) this.layout = k.layout;
    const ids = this._frameIds(this._lookIds(k.look));
    /* layout:text＝畫面整塊留給文字（式子放正中央）。同時又要看一個主體時，兩者一定疊在一起（式子壓在表格看板上）：有主體就改成置中，式子在上、主體往下讓位 */
    if ((k.layout || this._layout) === 'text' && ids.length) { k = Object.assign({}, k, { layout: 'center' }); this.layout = 'center'; }
    const lp = Array.isArray(k.look) && !this._isPointLook(k.look) ? k.look.filter(x => Array.isArray(x) && x.length === 3 && x.every(isNum)) : [];
    const look = (ids.length && !this._isPointLook(k.look) ? this._resolveLook(lp.length ? [...ids, ...lp] : ids) : this._resolveLook(k.look)) || c.look.clone();
    let dir = new T.Vector3().subVectors(c.pos, c.look); if (dir.lengthSq() < 1e-8) dir.set(0, 0.3, 1); dir.normalize();
    if (isNum(k.yaw) || isNum(k.pitch)) {
      const cy = Math.atan2(dir.x, dir.z) / DEG, cp = Math.asin(clamp(dir.y, -1, 1)) / DEG;
      const yaw = (isNum(k.yaw) ? k.yaw : cy) * DEG, pit = clamp(isNum(k.pitch) ? k.pitch : cp, -10, 80) * DEG;
      dir.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit));
    }
    const boards = ids.map(id => this._get(id)).filter(o => o && o.board);
    if (boards.length >= 2 && boards.length === ids.length) this._packBoards(boards.filter(o => !o.layerOf));
    const ZO = this._zoneOrigin(); let pos = V(k.pos); if (pos) pos.add(ZO);
    /* 只看看板時，模型給的 pos 只當「從哪個方向看」：角度與距離仍由引擎保證字是正的、看得清楚 */
    if (pos && boards.length && boards.length === ids.length && !lp.length) { const d2 = pos.clone().sub(look); if (d2.lengthSq() > 1e-6) dir = d2.normalize(); pos = null; }
    if (boards.length && !pos) this._faceBoard(dir, boards[0]);
    const fov = clamp(isNum(k.fov) ? k.fov : c.fov, 14, 70);
    /* 距離由引擎決定：主體（含箭頭，不含底下的底座）剛好完整入鏡是最近；模型給的 dist 只當「想鬆一點」的提示，最多退到 1.6 倍。
       看板在畫面裡時，最小的字至少要有畫面高度的 3%，不然推近到看得清楚（但看板仍完整入鏡） */
    this._fit = null;
    /* 模型給 pos 也只當「從哪個方向、想多遠」：主體一定完整入鏡（太近退到剛好、太遠最多 1.6 倍），之後也跟著取景 */
    if (pos && ids.length) { const d2 = pos.clone().sub(look), L = d2.length(); if (L > 1e-4) { dir = d2.divideScalar(L); if (!isNum(k.dist)) k = Object.assign({}, k, { dist: L }); } pos = null; }
    if (!pos) {
      const tight = k.tight || isNum(k.dist) || (boards.length && boards.length === ids.length && !lp.length);   // 看板是平的、邊界確定，可以框緊一點
      const fd = ids.length ? this._fitDist(ids, look, dir, fov, k.layout || this.layout, tight, lp.map(x => V(x).add(ZO))) : 1.5;
      const onlyBoards = boards.length && boards.length === ids.length && !lp.length;   // 看板是主角（2D）：畫幅最大，模型寫的 dist 不採用（推到剛好完整入鏡）
      let dist = isNum(k.dist) && !onlyBoards ? clamp(k.dist, fd, fd * 1.6) : fd;
      const cap = this._boardCap(boards, fov); if (cap) dist = Math.min(dist, Math.max(cap, fd));
      pos = look.clone().addScaledVector(dir, dist);
      if (ids.length) this._fit = { ids, look: k.look, fov, layout: k.layout || this.layout, tight, ratio: dist / fd, d0: isNum(k.dist) && !onlyBoards ? k.dist : null, boards, t: 0 };
    }
    if (this.set.ground != null) pos.y = Math.max(pos.y, this.set.ground + 0.03 * this.set.scale);
    // 俯仰限制：不翻滾、不倒立
    const dv = new T.Vector3().subVectors(pos, look), dl = dv.length(), el = Math.asin(clamp(dv.y / Math.max(dl, 1e-6), -1, 1));
    if (el > 82 * DEG) { const h = Math.cos(82 * DEG) * dl; const hx = Math.hypot(dv.x, dv.z) || 1; dv.x *= h / hx; dv.z *= h / hx; dv.y = Math.sin(82 * DEG) * dl; pos = look.clone().add(dv); }
    const via = Array.isArray(k.via) ? k.via.map(V).filter(Boolean).map(v => v.add(ZO)) : (k._via || []);
    const path = new T.CatmullRomCurve3([c.pos.clone(), ...via, pos.clone()], false, 'centripetal');
    const l0 = c.look.clone(), f0 = c.fov, fc0 = c.focus, d0 = c.dof;
    const focusTo = k.focus != null ? (isNum(k.focus) ? k.focus : (this._resolveLook(k.focus) || look).distanceTo(pos)) : look.distanceTo(pos);
    const dofTo = isNum(k.dof) ? clamp(k.dof, 0, 1) : c.dof;
    const ox0 = c.ox, oy0 = c.oy, [ox1, oy1] = this._offsetFor(k.layout || this.layout);
    let ease = k.ease || 'inout', dur2 = dur;
    if (this._descending) { this._descending = false; ease = 'out'; dur2 = Math.max(dur, 2.8); }   // 開場還在往下降：直接順著速度接到第一個畫面，不先停下
    c.moving = true; if (this._camTw) this._camTw.dead = true;
    /* 看板不繞：繞著看板轉會讓它越來越斜，持續取景只好一直拉遠（字越講越小）；看板只留極慢的推近 */
    c.drift = Object.assign({ yaw: boards.length ? 0 : 1.0, dolly: 0.004, rise: 0 }, k.drift === 0 || k.drift === false ? { yaw: 0, dolly: 0, rise: 0 } : (k.drift || {}));
    const fol = this._flw = { ids: lp.length ? [] : ids.slice(), off: new T.Vector3(), last: null };   // 看的東西在動（公轉、移動、擺盪）：鏡頭跟著它，運鏡途中也把終點跟著挪
    const tw = this._camTw = this.tween(0, dur2, (p) => {
      c.pos.copy(path.getPoint(p)).addScaledVector(fol.off, p); c.look.lerpVectors(l0, look.clone().add(fol.off), p); c.fov = f0 + (fov - f0) * p; c.focus = fc0 + (focusTo - fc0) * p; c.dof = d0 + (dofTo - d0) * p; c.ox = ox0 + (ox1 - ox0) * p; c.oy = oy0 + (oy1 - oy0) * p;
    }, ease, null, () => { if (this._camTw === tw) { c.moving = false; if (!k._auto) this._checkFrame(k); } });
    this._focusId = k.focus != null && !isNum(k.focus) ? k.focus : (ids.length ? ids[0] : null);
  }
  /* 開場：鏡頭從高空慢慢往下降到地面高度（一直在動、不原地轉）；第一段的鏡頭一來就順著接過去 */
  descend(dur = 9) {
    const c = this.cam, top = new T.Vector3(3, 48, 30), mid = new T.Vector3(1.4, 7, 7.5), low = new T.Vector3(0.9, 0.6, 1.4), l0 = new T.Vector3(0, 0, -1.5), l1 = new T.Vector3(0, 0.1, 0);
    c.pos.copy(top); c.look.copy(l0); c.drift = { yaw: 0, dolly: 0, rise: 0 }; this._fit = null;
    const path = new T.CatmullRomCurve3([top, mid, low], false, 'centripetal'); this._descending = true;
    c.moving = true; if (this._camTw) this._camTw.dead = true;
    const tw = this._camTw = this.tween(0, dur, (p) => { c.pos.copy(path.getPoint(p)); c.look.lerpVectors(l0, l1, p); c.focus = c.pos.distanceTo(c.look); }, 'out', null, () => { if (this._camTw === tw) { c.moving = false; this._descending = false; c.drift = { yaw: 0.6, dolly: 0.002, rise: 0 }; } });
  }
  /* 取景底線：鏡頭停下後量畫面。看得到的物件太小（主體不到畫面 4%）或畫面是空的，就自動推近到主體完整入鏡 */
  _checkFrame(k) {
    const cam = this.camera; this._applyCam(); cam.updateMatrixWorld();
    const vis = [...this.objs.values()].filter(o => SOLID.has(o.kind) && o.root.visible && o.opacity > 0.3 && (!o.zone || o.zone.name === this.zone));
    /* 主體不一定是實心物件：曲面、曲線、座標軸、箭頭也是畫面內容。只看實心的會把「看三個平面」當成畫面空的，改去推近旁邊一顆小球 */
    const shown = (o) => o.root.visible && o.opacity > 0.3 && (!o.zone || o.zone.name === this.zone) && !this._box(o).isEmpty();
    const lk = this._lookIds(k.look); for (const id of lk) { const o = this._get(id); if (o && !vis.includes(o) && shown(o)) vis.push(o); }
    if (!vis.length) return;
    const area = (list) => { let x0 = 1, y0 = 1, x1 = -1, y1 = -1, any = false; for (const o of list) { const b = this._box(o); for (let i = 0; i < 8; i++) { const q = new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam); if (q.z > 1) continue; any = true; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } } if (!any) return 0; x0 = Math.max(x0, -1); y0 = Math.max(y0, -1); x1 = Math.min(x1, 1); y1 = Math.min(y1, 1); return x1 > x0 && y1 > y0 ? (x1 - x0) * (y1 - y0) / 4 : 0; };
    const ids = this._lookIds(k.look).filter(id => vis.some(o => o.id === id));
    const subj = ids.length ? ids : vis.map(o => o.id);
    if (this._fit && subj.some(id => { const o = this._get(id); return o && this._isMoving(o); })) return;   // 在動的主體交給持續取景（含整條軌道），不要只對準它現在的位置
    const a = area(subj.map(id => this._get(id)).filter(Boolean));
    if (a >= 0.012) return;
    this._issue(a === 0 ? '鏡頭停下時畫面上看不到主體，已自動對準' : '主體在畫面上太小，已自動推近');
    // 推到主體約佔畫面三分之一（不是塞滿），保留模型原本的角度
    const look = this._resolveLook(subj), dir = new T.Vector3().subVectors(this.cam.pos, this.cam.look).normalize();
    const fd = look ? this._fitDist(subj, look, dir, this.cam.fov, k.layout || this.layout, false) : 1.5;
    this.camTo({ look: subj, dist: fd * 1.9, dur: 1.1, ease: 'inout', layout: k.layout, _auto: true });
  }
  _isPointLook(look) { return Array.isArray(look) && look.length === 3 && look.every(isNum) || (typeof look === 'string' && look.indexOf('.') > 0 && !this.objs.has(this.zone + '/' + look)); }
  /* 取景主體：同時看「東西」和它底下的底座（桌子、平台、斜面…）時，底座不算進取景，免得主體被底座撐小。只看底座本身就照看 */
  _frameIds(ids) {
    if (ids.length < 2) return ids; const set = new Set(ids);
    const bases = new Set(); for (const id of ids) { const o = this._get(id); const s = o && o.support; if (s && s.id && set.has(s.id) && !o.board) bases.add(s.id); }
    const out = ids.filter(id => !bases.has(id)); return out.length ? out : ids;
  }
  /* 鏡頭轉到看板正面附近（左右最多偏 25 度、俯仰 -5~18 度）：斜看或從背面看，字就讀不清 */
  _faceBoard(dir, o) {
    if (o.face === 'cam') { const p = Math.asin(clamp(dir.y, -1, 1)); const q = clamp(p, -5 * DEG, 18 * DEG); if (q !== p) { const h = Math.hypot(dir.x, dir.z) || 1; dir.set(dir.x / h * Math.cos(q), Math.sin(q), dir.z / h * Math.cos(q)); } return; }
    /* 平放的看板（紙放在桌上、地圖攤在地上）：從上方斜看（俯角 50~78°），而且站在字的下方，字才是正的 */
    const n3 = o.root.getWorldDirection(new T.Vector3());
    if (n3.y > 0.7) { const up = new T.Vector3(0, 1, 0).applyQuaternion(o.root.getWorldQuaternion(new T.Quaternion())); up.y = 0; if (up.lengthSq() < 1e-6) up.set(0, 0, -1); up.normalize();
      const ny = Math.atan2(-up.x, -up.z); let dy = Math.atan2(dir.x, dir.z) - ny; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const yaw = ny + clamp(dy, -25 * DEG, 25 * DEG), pit = clamp(Math.asin(clamp(dir.y, -1, 1)), 50 * DEG, 78 * DEG);
      dir.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)); return; }
    const n = n3.clone(); n.y = 0; if (n.lengthSq() < 1e-6) return; n.normalize();
    const ny = Math.atan2(n.x, n.z); let dy = Math.atan2(dir.x, dir.z) - ny; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const yaw = ny + clamp(dy, -25 * DEG, 25 * DEG), pit = clamp(Math.asin(clamp(dir.y, -1, 1)), -5 * DEG, 18 * DEG);
    dir.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit));
  }
  /* 看板上最小的字要在畫面上夠大：回傳鏡頭最遠可以離多遠（公尺），沒看板回 0 */
  _boardCap(boards, fov) {
    let cap = 0; for (const o of boards || []) { const B = o.board; if (!B || !B.fit || !B.fit.length) continue;
      let fs = Infinity; for (const f of B.fit) if (f && f.fs) fs = Math.min(fs, f.fs); if (!isFinite(fs)) continue;
      const h = fs / 100 * B.w * (B.crop ? B.crop.s : 1) * (o.root.scale ? o.root.scale.x : 1); const d = h / (0.03 * 2 * Math.tan(fov * DEG / 2)); cap = cap ? Math.min(cap, d) : d; }
    return cap;
  }
  /* 看某物件時，掛在它身上、看得見的受力箭頭也算主體（箭頭不會被切出畫面） */
  _lookIds(look) { let ids = []; if (look == null) return ids; if (typeof look === 'string') ids = [look]; else if (Array.isArray(look) && look.length && !(look.length === 3 && look.every(isNum))) ids = look.filter(x => typeof x === 'string'); else return ids; if (this.groups) ids = ids.flatMap(x => this.groups.has(x) ? this.groups.get(x) : [x]);
    const on = new Set(ids.map(String)); for (const o of this.objs.values()) if (o.force && o.opacity > 0.05 && on.has(String(o.force.on)) && !on.has(o.id) && (!o.zone || o.zone.name === this.zone)) ids.push(o.id);
    /* 看一個正在繞別人轉的東西（行星、電子）：連中心那個一起看，整圈軌道入鏡，才看得出近快遠慢 */
    for (const id of ids.slice()) { const o = this._get(id); if (o && o._around && this._isMoving(o) && !ids.includes(o._around) && this._get(o._around)) ids.push(o._around); }
    /* 主體身上的部件（柱子上的柱頭、瓶子的蓋子、機器人的手）：模型常分開畫，又只看主體名字，部件就被切出畫面。
       跟主體貼在一起（間隙不到 2 公分）、又比主體小的實心物件算主體的一部分；底座、地面這類比它大的不算 */
    const subj = ids.map(id => this._get(id)).filter(o => o && !o.board && SOLID.has(o.kind)); if (subj.length && subj.length <= 3) {
      const sb = subj.map(o => ({ o, b: this._box(o), d: this._box(o).getSize(new T.Vector3()).length() }));
      for (let pass = 0; pass < 3; pass++) { let added = false;   // 部件上的部件（柱頭上的頂板）也算：一層一層往外找
        for (const o of this.objs.values()) { if (on.has(o.id) || ids.includes(o.id) || o.board || !SOLID.has(o.kind) || !o.root.visible || o.opacity < 0.3 || (o.zone && o.zone.name !== this.zone)) continue;
          const b = this._box(o), d = b.getSize(new T.Vector3()).length();
          const q = sb.find(q => d < q.d * 0.8 && q.b.clone().expandByScalar(0.02).intersectsBox(b) && !(q.o.support && q.o.support.id === o.id));
          if (q) { ids.push(o.id); sb.push({ o, b, d: q.d }); added = true; } }
        if (!added) break; } }
    /* 看的是已經收起來的看板（模型換了一張新的放在同一個位置，鏡頭還寫舊的 id）：改看現在在那個位置的看板。
       不換的話，新看板夾在鏡頭和舊看板中間，被前景遮擋規則當成擋路的淡掉，畫面只剩空的 */
    const R = (o) => { const b = this._box(o); return b; };
    for (let i = 0; i < ids.length; i++) { const o = this._get(ids[i]); if (!o || !o.board || !o._hidden) continue; const b = R(o), sb = b.getSize(new T.Vector3()), ab = sb.x * sb.y || sb.z * sb.y;
      const rep = [...this.objs.values()].filter(q => q !== o && q.board && !q.layerOf && !q._hidden && !q.dead && !(q.spec && q.spec.hide && !q._shown) && !q.deferred && (!q.zone || !o.zone || q.zone === o.zone) && !ids.includes(q.id) && (() => { const c = R(q), sc = c.getSize(new T.Vector3()), ac = sc.x * sc.y || sc.z * sc.y, ix = Math.max(0, Math.min(b.max.x, c.max.x) - Math.max(b.min.x, c.min.x)) || Math.max(0, Math.min(b.max.z, c.max.z) - Math.max(b.min.z, c.min.z)), iy = Math.max(0, Math.min(b.max.y, c.max.y) - Math.max(b.min.y, c.min.y)); return ix * iy > 0.5 * Math.min(ab, ac); })());
      if (rep.length) { ids.splice(i, 1, ...rep.map(q => q.id)); i += rep.length - 1; } }
    return ids; }
  _resolveLook(look) {
    if (look == null) return null;
    if (typeof look === 'string' && look.indexOf('.') > 0 && !this.objs.has(this.zone + '/' + look)) { const p = this._refPoint(look); if (p) return p; }
    if (Array.isArray(look) && look.length === 3 && look.every(isNum)) return V(look).add(this._zoneOrigin());
    const ids = this._lookIds(look); const pts = this._lookPts(look); if (!ids.length && !pts.length) return null;
    /* 一起看的東西有的在繞圈（地球繞太陽）、有的不動：把整個軌道範圍框進來，不然一轉就出框 */
    const b = new T.Box3(), os = ids.map(id => this._get(id)).filter(Boolean), mixed = os.some(o => !this._isMoving(o));
    for (const o of os) { b.union(this._box(o)); if (mixed && o._range) b.union(o._range); } for (const q of pts) b.expandByPoint(q); this._aboveGround(b);
    return b.isEmpty() ? null : b.getCenter(new T.Vector3());
  }
  /* look 陣列裡混寫的座標點（[[0,0.3,0],"earth"]：太陽所在的點加上地球） */
  _lookPts(look) { return Array.isArray(look) && !(look.length === 3 && look.every(isNum)) ? look.filter(x => Array.isArray(x) && x.length === 3 && x.every(isNum)).map(x => V(x).add(this._zoneOrigin())) : []; }
  _offsetFor(layout) { const r = this.safeRect(layout); return [0.5 - (r.x0 + r.x1) / 2, 0.5 - (r.y0 + r.y1) / 2]; }
  /* 自動取景：找最近的距離，讓看的物件完整落在安全區（不被圓角、外框、字幕切到） */
  /* 地板下面的部分看不到（不透明地板擋住）：取景只算地面以上，不然一張從地底穿上來的曲面會讓鏡頭退到很遠、對準地底 */
  _aboveGround(b) { const gy = this.set && this.set.ground; if (gy == null || b.isEmpty() || b.max.y <= gy + 0.01) return b; if (b.min.y < gy) b.min.y = gy; return b; }
  _fitDist(ids, look, dir, fov, layout, tight, extra) {
    const b = new T.Box3(), os = ids.map(id => this._get(id)).filter(Boolean), mixed = (extra && extra.length) || os.some(o => !this._isMoving(o));
    for (const o of os) { b.union(this._box(o)); if (mixed && o._range) b.union(o._range); } for (const q of extra || []) b.expandByPoint(q); this._aboveGround(b);
    if (b.isEmpty()) return Math.max(0.6, look.distanceTo(this.cam.pos)) || 1.5;
    const cam = this.camera.clone(); cam.fov = fov; const r = this.safeRect(layout), [ox, oy] = this._offsetFor(layout);
    cam.setViewOffset(this.W, this.H, this.W * ox, this.H * oy, this.W, this.H);
    const pad = tight ? 0.97 : 0.86;
    const nx0 = (2 * r.x0 - 1), nx1 = (2 * r.x1 - 1), ny0 = 1 - 2 * r.y1, ny1 = 1 - 2 * r.y0;
    const cx = (nx0 + nx1) / 2, cy = (ny0 + ny1) / 2, hx = (nx1 - nx0) / 2 * pad, hy = (ny1 - ny0) / 2 * pad;
    const corners = []; for (let i = 0; i < 8; i++) corners.push(new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
    const ok = (d) => { cam.position.copy(look).addScaledVector(dir, d); cam.up.set(0, 1, 0); cam.lookAt(look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      for (const p of corners) { const q = p.clone().project(cam); if (q.z > 1 || Math.abs(q.x - cx) > hx || Math.abs(q.y - cy) > hy) return false; } return true; };
    let lo = 0.05, hi = 300; if (!ok(hi)) return 6;
    for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
    return hi;
  }
  _applyCam() {
    const c = this.cam, cam = this.camera; if (!c) return;
    cam.fov = c.fov; cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look);
    cam.setViewOffset(this.W, this.H, this.W * c.ox, this.H * c.oy, this.W, this.H);
    cam.updateProjectionMatrix();
  }
  /* 不出框：自動取景的目標在動或變大時，鏡頭平順地跟著調整距離與注視點 */
  _keepFramed(dt) {
    const f = this._fit, c = this.cam; if (!f || c.moving) return;
    f.t += dt; if (f.t < 0.2) return; f.t = 0;
    const ids = (f.look != null ? this._frameIds(this._lookIds(f.look)) : f.ids).filter(id => this._get(id)), fp = this._lookPts(f.look), look = this._resolveLook(fp.length ? [...ids, ...(f.look.filter(x => Array.isArray(x)))] : ids); f.ids = ids; if (!look || !ids.length) return;
    const dir = new T.Vector3().subVectors(c.pos, c.look).normalize();
    const fd = this._fitDist(ids, look, dir, c.fov, f.layout, f.tight, this._lookPts(f.look)); let want = f.d0 != null ? clamp(f.d0, fd, fd * 1.6) : fd * f.ratio;   // 模型寫的是「大約多遠」：主體後來變大（開始繞圈、長出來）時照那個距離、最少完整入鏡，不要把當初的倍數乘到新的距離上（越拉越遠）
    const cap = this._boardCap(f.boards, c.fov); if (cap) want = Math.min(want, Math.max(cap, fd));
    if (f.hold) want = Math.max(c.pos.distanceTo(c.look), fd);
    const [ox, oy] = this._offsetFor(f.layout); f.target = { look, dist: want, ox, oy };
  }
  _drift(dt) {
    const c = this.cam; if (c.moving) return; const d = c.drift || {};
    const f = this._fit; if (f && f.target) { const k = 1 - Math.exp(-dt * 2.2); const dir = new T.Vector3().subVectors(c.pos, c.look); const L = dir.length(); dir.normalize(); c.look.lerp(f.target.look, k); const nd = L + (f.target.dist - L) * k; c.pos.copy(c.look).addScaledVector(dir, nd); c.focus = nd; if (isNum(f.target.ox)) { c.ox += (f.target.ox - c.ox) * k; c.oy += (f.target.oy - c.oy) * k; } }
    if (d.yaw) { const v = new T.Vector3().subVectors(c.pos, c.look); v.applyAxisAngle(new T.Vector3(0, 1, 0), d.yaw * DEG * dt); c.pos.copy(c.look).add(v); }
    if (d.dolly && !(f && f.target)) { const v = new T.Vector3().subVectors(c.pos, c.look); const L = v.length(); if (L > 0.15) c.pos.copy(c.look).addScaledVector(v, 1 - d.dolly * dt); }
    if (d.rise) { c.pos.y += d.rise * dt; c.look.y += d.rise * dt; }
  }
  /* 看板配合主體尺度：看板比一起看的實物大 4 倍以上，縮到實物的 1.5 倍（字跟著縮，鏡頭靠近後在畫面上一樣大），縮完再避開主體 */
  _scaleBoards() {
    for (const o of this.objs.values()) { if (!o._scaleWith || !o.board) continue; if (this.time > o._swUntil) { o._scaleWith = null; continue; }
      const S = o._scaleWith.map(id => this._get(id)).filter(Boolean); if (S.length < o._scaleWith.length) continue;
      const sz = S.reduce((u, x) => u.union(this._box(x)), new T.Box3()).getSize(new T.Vector3()), sMax = Math.max(sz.x, sz.y, sz.z), h = this._box(o).getSize(new T.Vector3()).y / (o.root.scale.y || 1);
      if (!(sMax > 0) || h < 4 * sMax) continue; o._scaleWith = null; const s0 = o.root.scale.x, s1 = Math.max(0.15, 1.5 * sMax / h), bt = o._swBeat, cS = S.reduce((u, x) => u.union(this._box(x)), new T.Box3()).getCenter(new T.Vector3()).sub(this._origin(o)), p0 = o.root.position.clone();
      /* 連看板離主體的距離也一起縮（以主體為中心縮放整個構圖）：只縮板子、位置不動，板子還是飄在遠處，鏡頭一樣要拉遠 */
      this.tween(0, 0.5, q => { const k = (s0 + (s1 - s0) * q) / s0; o.root.scale.setScalar(s0 * k); o.root.position.copy(cS).addScaledVector(p0.clone().sub(cS), k); o._lastM = null; if (q >= 1) { o.root.updateMatrixWorld(true); this._resolveOverlap(o, bt); } }, 'inout'); }
  }
  /* 鏡頭進到物體裡（穿越轉場）：把那個物體淡掉，看不到內面 */
  _camCollide(dt) {
    const p = this.camera.position;
    this._scaleBoards();
    /* 擋住主體的東西淡掉（電影的前景遮擋處理）：從鏡頭到正在看的主體拉一條線，線先穿過的其他物件（看板、大物件）變半透明，不再擋 */
    this._occT = (this._occT || 0) + dt; if (this._occT > 0.15) { this._occT = 0; this._occ = new Set();
      const subj = this._fit && this._fit.ids ? this._fit.ids.map(id => this._get(id)).filter(Boolean) : [];
      const tg = subj.length ? subj.map(o => this._box(o).getCenter(new T.Vector3())) : [this.cam.look.clone()];
      const grp = new Set(subj.map(o => o.spec && o.spec._grp).filter(Boolean)); const skip = new Set(subj); for (const o of this.objs.values()) if (o.spec && grp.has(o.spec._grp)) skip.add(o); for (const o of subj) { let s = o.support; while (s && s.id) { const q = this._get(s.id); if (!q || skip.has(q)) break; skip.add(q); s = q.support; } }
      const ray = new T.Ray(); const hitP = new T.Vector3(); const sb = subj.map(o => this._box(o)); const sd = sb.length ? sb.reduce((u, x) => u.union(x), new T.Box3()).getSize(new T.Vector3()).length() : 0;
      for (const t of tg) { const d = t.clone().sub(p), L = d.length(); if (L < 1e-3) continue; ray.set(p, d.divideScalar(L));
        for (const o of this.objs.values()) { if (skip.has(o) || !SOLID.has(o.kind) || !o.root.visible || (o.zone && o.zone.name !== this.zone)) continue;
          const b = this._box(o); if (b.containsPoint(t)) continue;
          /* 只淡掉「大到會擋住畫面」的前景（看板、牆、別的大物件）；跟主體碰在一起的小東西（碗裡的茶筅、手上的工具）是戲的一部分，不淡 */
          if (sb.some(x => x.intersectsBox(b))) continue; if (b.getSize(hitP).length() < sd * 0.6) continue;
          if (ray.intersectBox(b, hitP) && hitP.distanceTo(p) < L - 0.02) this._occ.add(o); } }
      /* 看板被這裡淡到全透明時 root.visible 會變 false：判斷「還在畫面上」改看 camFade，不然下一輪又被當成沒在畫面上、淡回來，一閃一閃 */
      /* 正在看的看板後面還有別的看板，從鏡頭看過去疊在一起（字疊字讀不了）：後面那張也淡掉 */
      const sbd = subj.filter(o => o.board); if (sbd.length) { const cam = this.camera; cam.updateMatrixWorld(); const v = new T.Vector3();
        const scr = (b) => { const r = [Infinity, Infinity, -Infinity, -Infinity]; for (let k = 0; k < 8; k++) { v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).project(cam); r[0] = Math.min(r[0], v.x); r[1] = Math.min(r[1], v.y); r[2] = Math.max(r[2], v.x); r[3] = Math.max(r[3], v.y); } return r; };
        const S = sbd.map(o => ({ r: scr(this._box(o)), d: this._box(o).getCenter(new T.Vector3()).distanceTo(p) }));
        for (const o of this.objs.values()) { if (!o.board || skip.has(o) || o.layerOf || !(o.root.visible || o.camFade < 1) || o.opacity < 0.05 || sbd.some(x => x.layerOf === o.id)) continue; const b = this._box(o), d = b.getCenter(new T.Vector3()).distanceTo(p), r = scr(b), ar = (r[2] - r[0]) * (r[3] - r[1]);
          if (S.some(q => d > q.d + 0.15 && Math.max(0, Math.min(r[2], q.r[2]) - Math.max(r[0], q.r[0])) * Math.max(0, Math.min(r[3], q.r[3]) - Math.max(r[1], q.r[1])) > 0.12 * Math.min(ar, (q.r[2] - q.r[0]) * (q.r[3] - q.r[1])))) this._occ.add(o); } }
      /* 畫面上方的式子／大數字是現在要讀的重點：不是主體的看板剛好在式子後面（字疊字），那張看板淡掉 */
      if (this.overlay && (this.overlay.eq || this.overlay.num) && this.layout === 'center') { const cam = this.camera; cam.updateMatrixWorld(); const v = new T.Vector3(), tr = this.textRect();
        const nL = this.overlay.eq ? this._eqLines(this.overlay.eq.text).length : 1, cy = (tr.y0 + tr.y1) / 2, ey0 = 1 - 2 * (cy + 0.045 * nL), ey1 = 1 - 2 * (cy - 0.045 * nL), ex0 = 2 * tr.x0 - 1, ex1 = 2 * tr.x1 - 1;
        for (const o of this.objs.values()) { const ob = o.layerOf ? this._get(o.layerOf) || o : o;   // 圖層跟著底圖一起決定（主體的圖層不淡）
          if (!o.board || skip.has(o) || skip.has(ob) || !(o.root.visible || o.camFade < 1) || o.opacity < 0.05 || (o.zone && o.zone.name !== this.zone)) continue; const b = this._box(ob), r = [Infinity, Infinity, -Infinity, -Infinity];
          for (let k = 0; k < 8; k++) { v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).project(cam); r[0] = Math.min(r[0], v.x); r[1] = Math.min(r[1], v.y); r[2] = Math.max(r[2], v.x); r[3] = Math.max(r[3], v.y); }
          if (Math.min(r[2], ex1) - Math.max(r[0], ex0) > 0 && Math.min(r[3], ey1) - Math.max(r[1], ey0) > 0.02) this._occ.add(o); } }
      /* 不是主體的看板被畫面邊緣或字幕切掉一大塊（只露出半張、字讀不完整）：淡掉，不留半張殘字在畫面邊上。整張在畫面裡或整張在外面都不動 */
      if (subj.length) { const cam = this.camera; cam.updateMatrixWorld(); const v = new T.Vector3();
        for (const o of this.objs.values()) { const ob = o.layerOf ? this._get(o.layerOf) || o : o; if (!o.board || skip.has(o) || skip.has(ob) || !(o.root.visible || o.camFade < 1) || o.opacity < 0.05 || (o.zone && o.zone.name !== this.zone)) continue;
          const b = this._box(ob), r = [Infinity, Infinity, -Infinity, -Infinity]; let behind = false;
          for (let k = 0; k < 8; k++) { v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).project(cam); if (v.z > 1) behind = true; r[0] = Math.min(r[0], v.x); r[1] = Math.min(r[1], v.y); r[2] = Math.max(r[2], v.x); r[3] = Math.max(r[3], v.y); }
          if (behind) continue; const ar = (r[2] - r[0]) * (r[3] - r[1]); if (!(ar > 0)) continue; const S = this.safeRect('center', true), X0 = 2 * S.x0 - 1, X1 = 2 * S.x1 - 1, Y0 = 1 - 2 * S.y1, Y1 = 1 - 2 * S.y0, inA = Math.max(0, Math.min(r[2], X1) - Math.max(r[0], X0)) * Math.max(0, Math.min(r[3], Y1) - Math.max(r[1], Y0));   // 可讀範圍＝扣掉上方按鈕與下方字幕（被字幕壓住一半也算看不完整）
          const onS = Math.max(0, Math.min(r[2], 1) - Math.max(r[0], -1)) * Math.max(0, Math.min(r[3], 1) - Math.max(r[1], -1));   // 只露在字幕後面、畫面最下緣（可讀範圍外）的半張看板也算：原本只看可讀範圍，整張都在範圍外就不管，殘字留在字幕旁
          if (onS > 0.02 * ar && inA < 0.75 * ar) this._occ.add(o); } }
      /* 包在裡面的東西：從鏡頭看過去真的被外殼擋住才把外殼變透明（碗裡的茶從上面看得到，就不用） */
      const rc = new T.Raycaster();
      for (const o of this.objs.values()) { if (!o._emb) continue; o._xrNeed = false; const ms = []; o.root.traverse(x => { if (x.isMesh) ms.push(x); });
        for (const c of o._emb) { if (!(c.root.visible && c.opacity > 0.3 && this.objs.get(c.fk) === c)) continue; const q = this._box(c).getCenter(new T.Vector3()), d = q.clone().sub(p), L = d.length(); rc.set(p, d.divideScalar(L)); rc.far = L; if (rc.intersectObjects(ms, false).length) { o._xrNeed = true; break; } } } }
    for (const o of this.objs.values()) {
      if (o._emb) { const xw = o._xrNeed ? 0.42 : 1, xc = o.xray == null ? 1 : o.xray;
        if (xc !== xw) { o.xray = xw > xc ? Math.min(xw, xc + dt / 0.5) : Math.max(xw, xc - dt / 0.5); this._setOpacity(o, o.opacity); } }
      if (!SOLID.has(o.kind)) continue; const b0 = this._box(o), b = b0.clone().expandByScalar(Math.min(0.04 * this.set.scale, 0.15 * b0.getSize(new T.Vector3()).length()));   // 鏡頭快穿進去才淡掉；邊距跟物件大小走（幾公分的電晶體，鏡頭本來就只離它幾公分，固定 4 公分會把主體整個淡掉）
      const want = b.containsPoint(p) ? 0 : (this._occ && this._occ.has(o) ? (o.board ? 0 : 0.15) : 1), cur = o.camFade == null ? 1 : o.camFade;   // 看板淡到全透明：留一成五的字會變成浮在畫面上的殘影（字讀不清又搶視線）；實物留一點輪廓當空間線索
      if (cur !== want) { const nv = cur + Math.sign(want - cur) * dt / 0.25; o.camFade = want > cur ? Math.min(nv, want) : Math.max(nv, want); this._setOpacity(o, o.opacity); }
    }
  }

  /* ---------------- 動作 ---------------- */
  act(a, beat) {
    const dur = isNum(a.dur) ? Math.max(0.4, a.dur) : 0.6, ease = a.ease || 'inout';
    const G = this.groups; if (a.flow != null && G && G.has(String(a.flow))) { for (const w of G.get(String(a.flow))) this.act(Object.assign({}, a, { flow: w, n: undefined }), beat); return; }   // 每條分線依自己的長度分配點數   // 整個電路一起流
    const ids = (v) => (Array.isArray(v) ? v : [v]).flatMap(x => G && G.has(String(x)) ? G.get(String(x)) : [this._itemRef(String(x))]);
    /* 動作寫的是一群複製品（n 個電子、整個電路）或一串 id：每一個都做一次 */
    for (const k of ['move', 'turn', 'scale', 'grow', 'spin', 'orbit', 'oscillate', 'swing', 'stop', 'morph', 'set']) { const v = a[k]; if (v == null || typeof v === 'object' && !Array.isArray(v)) continue;
      if (Array.isArray(v) ? v.length > 1 || (v.length === 1 && G && G.has(String(v[0]))) : G && G.has(String(v))) { const list = ids(v); if (list.length) { const MAIN = /^(show|hide|remove|tint|untint|undim|dim|label|unlabel|eq|title|num|step|flow|spot|tag|move|turn|scale|grow|spin|orbit|oscillate|swing|stop|morph|set|play|arrow)$/, one = {}; for (const [x, y] of Object.entries(a)) if (!MAIN.test(x)) one[x] = y; list.forEach(id => this.act(Object.assign({}, one, { [k]: id }), beat)); a = Object.assign({}, a); delete a[k]; } } }
    const get = (id) => { const o = this._get((id)); if (!o) this._issue('找不到物件「' + id + '」'); return o; };
    if (a.show != null) for (const id of ids(a.show)) { const o = get(id); if (o) { o._hidden = false; const v0 = o.opacity; this.tween(0, dur, p => this._setOpacity(o, v0 + (1 - v0) * p), ease); } }
    if (a.hide != null) for (const id of ids(a.hide)) { const o = get(id); if (o) { o._hidden = true; const v0 = o.opacity; this.tween(0, o.board && !isNum(a.dur) ? dur * 0.45 : dur, p => this._setOpacity(o, v0 * (1 - p)), o.board && !isNum(a.dur) ? 'out' : ease);   /* 看板收起來比較快（翻頁）：同一段通常馬上出現下一張，兩張一起半透明會疊成一團字 */ this._unlabel(o.id); } }
    if (a.remove != null) for (const id of ids(a.remove)) this.remove(id, dur);
    if ((a.move != null && a.along != null) || a.flow != null) { const pth = get(a.along != null ? a.along : a.flow); if (pth && !pth.board && !this._pathPts(pth) && !(a._tries > 25)) { a._tries = (a._tries || 0) + 1; this._schedule(0.2, () => this.act(a, beat)); return; } }   // 路徑上的素材還在載入：稍等再做
    if (a.move != null && a.along != null) { const o = get(a.move), pth = get(a.along); const pts = pth && this._pathPts(pth); if (o && pts) { const OZ = this._origin(o), curve = new T.CatmullRomCurve3(pts.map(v => v.clone().sub(OZ)), !!(pth.wire && pth.wire.close)); const lift = o.half ? o.half.y : 0; o.support = null; o.free = true; const loops = a.loop ? (a.loop === true ? 99 : +a.loop) : 1; this.tween(0, dur * loops, p => { const q = (p * loops) % 1; o.root.position.copy(curve.getPointAt(q)); o.root.position.y -= lift; }, 'linear'); } else this._issue('沿路徑移動：找不到「' + a.along + '」這條路徑（要用 wire、tube 或 curve 的 id）'); }
    else if (a.flow != null && get(a.flow) && get(a.flow).board) { const bo = get(a.flow), B = bo.board;
      /* 電流動畫只能沿畫出來的導線走：看板（含同一張圖的圖層）上沒有 wire、或 only 指名的導線不存在，畫面上就什麼都不會動，要告訴模型 */
      if (a.n !== 0) { const fam = [bo, ...[...this.objs.values()].filter(x => x.board && (x.layerOf === bo.id || (bo.layerOf && (x.id === bo.layerOf || x.layerOf === bo.layerOf))))];
        const ws = fam.flatMap(x => (x.spec && Array.isArray(x.spec.items) ? x.spec.items : []).concat(x.spec && Array.isArray(x.spec.append) ? x.spec.append : [])).filter(it => it && (it.t === 'wire' || it.t === 'net'));
        if (!ws.length) this._issue('看板「' + bo.id + '」上沒有導線，flow 沒有路可走：電路圖要用 {"t":"wire","id":"w1","from":"D1.a","to":"R.b"} 把符號的接腳接起來，電流才會沿導線流');
        else if (a.only) { const ids = new Set(ws.map(it => String(it.id))), miss = [].concat(a.only).map(String).filter(x => !ids.has(x)); if (miss.length) this._issue('看板「' + bo.id + '」找不到導線「' + miss.join('、') + '」（flow 的 only 要寫看板上 wire 的 id）'); } }
      B.flow = a.n === 0 ? null : { t0: this._bt || 0, color: a.color, speed: +a.speed ? +a.speed * 14 : 0, only: a.only ? new Set([].concat(a.only).map(String)) : null }; B.dirty = true; }
    else if (a.flow != null) { const pth = get(a.flow), pts = pth && this._pathPts(pth); if (pts) this._flow(pth, pts, a, dur); else this._issue('flow：找不到「' + a.flow + '」這條路徑'); }
    else if (a.move != null) { const o = get(a.move); if (o) { const p0 = o.root.position.clone(), rp = typeof a.to === 'string' ? this._resolveLook(a.to) : null, to = (rp ? rp.sub(this._origin(o)) : null) || V(a.to) || (a.by ? p0.clone().add(V(a.by)) : p0); const via = Array.isArray(a.via) ? a.via.map(V).filter(Boolean) : this._detour(o, p0, to); const path = new T.CatmullRomCurve3([p0, ...via, to]); o.support = null; o._mvUntil = this.time + dur; o._mvGoal = to.clone(); let lp = p0.clone(); this.tween(0, dur, p => { const q = path.getPoint(p); o.root.position.add(q.clone().sub(lp)); lp = q; }, ease); } }   /* 疊加位移（不是直接設位置）：同一時間引擎在排版（看板並排、靠攏）也在挪它時，兩個動作加在一起，不會互相蓋掉 */
    if (a.turn != null) { const o = get(a.turn); if (o) { const q0 = o.root.quaternion.clone(); const e = a.to ? new T.Euler(...V(a.to).multiplyScalar(DEG).toArray(), 'YXZ') : null; const q1 = e ? new T.Quaternion().setFromEuler(e) : q0.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(...V(a.by || [0, 90, 0]).multiplyScalar(DEG).toArray(), 'YXZ'))); const pvL = this._pivotL(o), c = pvL ? pvL.clone().add(this._origin(o)) : this._box(o).getCenter(new T.Vector3()), P0 = o.root.position.clone(), OZ = o.root.parent ? o.root.parent.getWorldPosition(new T.Vector3()) : new T.Vector3(), cl = c.clone().sub(OZ), r0 = P0.clone().sub(cl), qi = q0.clone().invert(), qt = new T.Quaternion();
        /* 繞物體自己的中心轉（不是繞底部）：翻面的牌、轉動的齒輪不會轉進地板 */
        this.tween(0, dur, p => { o.root.quaternion.slerpQuaternions(q0, q1, p); qt.copy(o.root.quaternion).multiply(qi); o.root.position.copy(cl).add(r0.clone().applyQuaternion(qt)); }, ease); } }
    /* 改參數：任何物件的數值欄位（斜面角度 deg、長度 len、半徑 r、高 h、size、長條 value…）平滑變到新值，物件跟著重建，放在它上面的東西跟著走 */
    if (a.set != null && this.repSpecs && this.repSpecs.has(String(a.set)) && !this._get(String(a.set))) { const s0 = this.repSpecs.get(String(a.set)), tgt = {};
      for (const [k, v] of Object.entries(a)) { if (['set', 'at', 'delay', 'dur', 'ease'].includes(k)) continue; if (k === 'to' && v && typeof v === 'object') Object.assign(tgt, v); else tgt[k] = v; }
      const v0 = Object.assign({}, s0.vars || {}), c0 = this._get(String(a.set) + '_0'), Z = c0 ? c0.zone : this._zoneOf(this.zone); let lastN = -1, lastP = -1;
      this.tween(0, Math.max(0.4, dur), p => { const sp = Object.assign({}, s0, { vars: Object.assign({}, v0) });
        for (const [k, v] of Object.entries(tgt)) { const lp = (x, y) => isNum(+x) && isNum(+y) && x !== '' && typeof x !== 'string' ? +x + (+y - +x) * p : (p < 1 ? x : y);
          if (k in (s0.vars || {})) sp.vars[k] = lp(v0[k], v); else sp[k] = k === 'n' ? Math.round(lp(s0.n, v)) : lp(s0[k], v); }
        if (p < 1 && sp.n === lastN && p - lastP < 0.08) return; lastN = sp.n; lastP = p; this._repeat(sp, Z); }, ease); }
    else if (a.set != null) { const o = get(a.set); if (o) { const s0 = o.spec, s1 = Object.assign({}, s0), keys = [];
        for (const [k, v] of Object.entries(a)) { if (['set', 'at', 'delay', 'dur', 'ease'].includes(k)) continue; if (k === 'to' && v && typeof v === 'object' && !Array.isArray(v)) { Object.assign(s1, v); keys.push(...Object.keys(v)); continue; } s1[k] = v; keys.push(k); }
        const lerp = (x, y, p) => isNum(x) && isNum(y) ? x + (y - x) * p : Array.isArray(x) && Array.isArray(y) && x.length === y.length ? x.map((v, i) => lerp(v, y[i], p)) : (p > 0 ? y : x);   // 開關、文字這類不能內插的值一開始就換（旁白說「按下開關」那一刻就要切）
        let lastP = -1; const Z = o.zone;
        this.tween(0, Math.max(0.4, dur), p => { if (p < 1 && p - lastP < 0.08) return; lastP = p; const sp = Object.assign({}, s0); for (const k of keys) sp[k] = lerp(s0[k], s1[k], p); sp.hide = false; const n = this.upsert(sp, Z); if (n) { this._setOpacity(n, Math.max(n.opacity, 1)); this._replaceDeps(n); } this._ct = 0; }, ease);   // 改了參數（開關、電阻值）：下一格就重解電路
        if (!keys.length) this._issue('set：「' + a.set + '」沒有寫要改哪個參數'); } }
    if (a.scale != null) { const o = get(a.scale); if (o && this._fit && (this._fit.ids || []).includes(o.id)) this._fit.hold = true;   // 主體在變大變小：鏡頭不跟著縮放（不然畫面上看起來一樣大，看不出變化），只在超出畫面時退後
      if (o) { const s0 = o.root.scale.clone(), s1 = Array.isArray(a.to) ? V(a.to) : new T.Vector3(1, 1, 1).multiplyScalar(isNum(a.to) ? a.to : 1); this.tween(0, dur, p => o.root.scale.lerpVectors(s0, s1, p), ease); } }
    if (a.morph != null) { /* 形狀匹配轉場：A 變形移到 B 的位置大小，然後交棒給 B */
      const A = get(a.morph), B = get(a.into); if (A && B && A === B) this._issue('「' + a.morph + '」morph 成自己，沒有變化：要變成別的形狀請先建另一個物件當 into'); if (A && B && A !== B) { const pa = A.root.position.clone(), pb = B.root.position.clone(), ba = this._box(A).getSize(new T.Vector3()), bb = this._box(B).getSize(new T.Vector3()); const sa = A.root.scale.clone(), k = new T.Vector3(bb.x / Math.max(ba.x, 1e-4), bb.y / Math.max(ba.y, 1e-4), bb.z / Math.max(ba.z, 1e-4)).multiply(sa);
        this._setOpacity(B, 0); this.tween(0, dur, p => { A.root.position.lerpVectors(pa, pb, p); A.root.scale.lerpVectors(sa, k, p); if (p > 0.6) { const q = (p - 0.6) / 0.4; this._setOpacity(B, q); this._setOpacity(A, 1 - q); } }, ease, null, () => { A.root.position.copy(pa); A.root.scale.copy(sa); }); } }
    if (a.tint != null) { const on = new Set(ids(a.tint)); for (const x of [...on]) { const k = x.indexOf('.'); if (k > 0 && this._get(x.slice(0, k)) && this._get(x.slice(0, k)).board) on.add(x.slice(k + 1)); }   /* 「看板id.項目id」：看板上用項目 id 比對 */
      for (const o of this.objs.values()) if (o.board) { o.board.hl = on; o.board.dirty = true; if (o.board.items.some(it => it && (on.has(String(it.id)) || on.has(String(it.ref))))) on.add(o.id); } for (const o of this.objs.values()) { if (o.free && o.kind !== 'force' && o.kind !== 'arrow' && o.kind !== 'bar' && !on.has(o.id)) continue; const t0 = o.tint, t1 = on.has(o.id) && !o.board ? 1 : 0, d0 = o.dim, d1 = on.has(o.id) ? 1 : (a.dim === false ? 1 : 0.3); this.tween(0, Math.max(0.4, dur), p => { o.tint = t0 + (t1 - t0) * p; o.dim = d0 + (d1 - d0) * p; this._paint(o); }, ease); } for (const L of this.overlay.labels) L.accent = on.has(L.id.split('/').pop()); }
    if (a.untint != null || a.undim != null) { for (const o of this.objs.values()) { if (o.board) { o.board.hl = new Set(); o.board.dirty = true; } const t0 = o.tint, d0 = o.dim; this.tween(0, Math.max(0.4, dur), p => { o.tint = t0 * (1 - p); o.dim = d0 + (1 - d0) * p; this._paint(o); }, ease); } for (const L of this.overlay.labels) L.accent = false; }
    if (a.dim != null && a.tint == null) for (const id of ids(a.dim)) { const o = get(id); if (o) { const d0 = o.dim; this.tween(0, 0.5, p => { o.dim = d0 + (0.3 - d0) * p; this._paint(o); }); } }
    if (a.label != null) { const o = get(a.label); if (o) { const txt = String(a.text || o.autoLabel || o.id); if ([...txt].length > 4) this._issue('標籤「' + txt + '」超過 4 個字'); this._unlabel(o.id); this.overlay.labels.push({ id: o.fk, text: txt, t0: this.time, end: a.keep ? Infinity : this.time + (isNum(a.fade) ? a.fade : Math.max(3, (this.beatEnd || 0) - this.time)), accent: false, side: a.side, pt: a.pt, part: typeof a.label === 'string' && a.label.indexOf('.') > 0 && a.label !== o.id ? a.label : null }); } }
    if (a.unlabel != null) for (const id of ids(a.unlabel)) this._unlabel(id);
    const ovKey = () => (this.overlay.eq ? this._eqLines(this.overlay.eq.text).length : 0) + ':' + !!this.overlay.num, ov0 = ovKey();
    if (a.eq != null) { const t = String(a.eq); if (t.split(/\s*[，；;]\s*|\n/).some(x => x.length > 40)) this._issue('式子太長：' + t); this.overlay.eq = t ? { text: t, t0: this.time, end: isNum(a.fade) ? this.time + a.fade : Infinity } : null; }
    if (a.num != null) this.overlay.num = { raw: isFinite(+a.num) && String(a.num).trim() !== '' ? null : String(a.num), value: +a.num || 0, unit: a.unit || '', dec: isNum(a.dec) ? a.dec : (String(a.num).split('.')[1] || '').length, t0: this.time, dur: isNum(a.dur) ? a.dur : 1.1, end: isNum(a.fade) ? this.time + a.fade : Infinity };
    if (a.title != null) { const busy = a.title && [...this.objs.values()].some(o => o.root && o.root.visible && (o.opacity == null || o.opacity > 0.05) && !o.ground);
      /* 片頭大標題畫在畫面正中間：畫面上已經有東西（看板、物件）時，就會蓋住它們。改成上方那條式子的位置（取景會讓出空間），上方已經有式子就不另外蓋一層 */
      if (busy) { if (!this.overlay.eq) this.overlay.eq = { text: String(a.title), t0: this.time, end: this.time + (isNum(a.fade) ? a.fade : Infinity) }; this.overlay.title = null; }
      else this.overlay.title = a.title ? { text: String(a.title), t0: this.time, end: this.time + (isNum(a.fade) ? a.fade : 2.6) } : null; }
    if (a.tag !== undefined) this.overlay.tag = a.tag ? { text: String(a.tag), t0: this.time } : null;
    if (a.clear) { this.overlay.eq = null; this.overlay.num = null; this.overlay.title = null; for (const L of this.overlay.labels) L.end = Math.min(L.end, this.time); }
    /* 上方的式子／大數字出現或變多行：主體要讓出的位置變了，照最後一次的鏡頭設定重新取景（不然式子蓋在看板、物件上） */
    if (ovKey() !== ov0 && this._lastCamK && (this.layout || 'center') === 'center') { const K = this._lastCamK; this._schedule(0.05, () => { if (this._lastCamK === K) this.camTo(Object.assign({}, K, { dur: 0.9, _refit: true })); }); }
    if (a.grow != null) for (const id of ids(a.grow)) { const o = get(id); if (!o) continue;
      if (o.bar) this.tween(0, isNum(a.dur) ? a.dur : 1.0, p => { o.bar.k = p; }, 'out');
      else if (o.curve) this.tween(0, isNum(a.dur) ? a.dur : 1.4, p => { o.curve.k = p; }, 'inout');
      else { const s1 = o.root.scale.clone(); this._setOpacity(o, 1); this.tween(0, dur, p => o.root.scale.copy(s1).multiplyScalar(Math.max(1e-3, p)), 'out'); } }
    if (a.step != null) { const o = get(a.step); if (o && o.board) { o.board.stepTo = isNum(a.to) ? a.to : (o.board.stepTo === Infinity ? 0 : o.board.stepTo + 1); o.board.dirty = true;
      /* 說要畫第 N 步、看板上卻沒有 k:N 的東西：旁白講了、畫面沒畫（例：講「用 OR 閘合起來」但圖上沒有 OR） */
      const its = (o.spec && Array.isArray(o.spec.items)) ? o.spec.items : [], open = its.some(x => x && x.t === 'hanzi' && x.by === 'stroke'), ks = its.flatMap(itemKs).filter(isNum); if (isNum(a.to) && ks.length && !open && o.board.stepTo > Math.max(...ks)) this._issue('看板「' + o.id + '」要顯示第 ' + o.board.stepTo + ' 步，但上面最多只有第 ' + Math.max(...ks) + ' 步的內容（旁白講到的東西沒畫上去）'); } }
    if (a.spot !== undefined) this._spot(a.spot, dur);
    if (a.layout) this.layout = a.layout;
    /* 物理：語意交給模型，數學交給引擎 */
    /* 放手：交給剛體物理（滑、滾、彈、碰撞、倒下、靜止都由物理算）。slide/roll/fall/launch 都是放手的別名 */
    const play = a.play ?? a.slide ?? a.roll ?? a.fall ?? a.launch;
    if (play != null) this._play(ids(play), a);
    if (a.swing != null) this._simSwing(get(a.swing), a);
    if (a.oscillate != null) this._simOsc(get(a.oscillate), a);
    if (a.orbit != null) this._simOrbit(get(a.orbit), a);
    if (a.spin != null && get(a.spin) && get(a.spin)._gearG) { const o = get(a.spin), rate = (isNum(a.rate) ? a.rate : 90) * DEG; o._gearDrive = true; this.sims.push({ o, t0: this.time, dur: isNum(a.dur) ? a.dur : 1e9, step: (dt) => { o._gang = (o._gang || 0) + rate * dt; } }); }   // 齒輪繞自己的軸轉；咬合的齒輪由引擎帶著轉
    else if (a.spin != null) { const o = get(a.spin); if (o) { const ax = V(a.axis) || new T.Vector3(0, 1, 0); ax.normalize(); const rate = (isNum(a.rate) ? a.rate : 90) * DEG; this.sims.push({ o, t0: this.time, dur: isNum(a.dur) ? a.dur : 1e9, step: (dt) => { const pv = this._pivotL(o); if (pv) o.root.position.sub(pv).applyAxisAngle(ax, rate * dt).add(pv); o.root.rotateOnWorldAxis(ax, rate * dt); } }); } }   // 有 pivot 就繞那個點轉（曲柄繞軸心）
    if (a.stop != null) { const set = new Set(ids(a.stop)); this.sims = this.sims.filter(s => { const hit = set.has(s.o.id) || (s.ids && [...s.ids].some(i => set.has(i))); if (hit && s.run) s.run.finish(); return !hit; }); }
  }
  _updateBoards(dt) {
    this._bt = (this._bt || 0) + dt;
    for (const o of this.objs.values()) { if (!o.board) continue;
      if (o.face === 'cam') { const f = this.camera.getWorldDirection(new T.Vector3()); if (Math.hypot(f.x, f.z) > 1e-3) o.root.rotation.set(0, Math.atan2(-f.x, -f.z), 0); }   // 面向鏡頭的「方向」（跟畫面平行），不是面向鏡頭那一點：並排的看板才會在同一個平面，不會各自轉向、邊緣互相蓋住
      if (o.board.dirty) { o.board.redraw(this._bt); this._boardCircuit(o); if (o.board.err && !o.board._errSent) { o.board._errSent = true; this._issue(o.board.err); } if (o.board.warn && !o.board._warnSent) { o.board._warnSent = true; this._issue(o.board.warn); } } }
  }
  _spot(id, dur) {
    const on = id ? this._get(id) : null, f0 = this.envDim, f1 = on ? 0.3 : 1;
    const base = { sun: this.set.sunI, env: this.set.envI, bg: new T.Color(this.set.bg) };
    this.tween(0, Math.max(0.5, dur), p => { const f = f0 + (f1 - f0) * p; this.envDim = f; this.sun.intensity = base.sun * f; this.scene.environmentIntensity = base.env * f; this.scene.background = base.bg.clone().multiplyScalar(f); this.fill.intensity = 0.35 * f;
      const sg = this.set.group.userData; if (sg.sky) sg.sky.material.uniforms.k.value = f; for (const m of sg.gridMats || []) m.uniforms.k.value = 0.4 + 0.6 * f;
      for (const o of this.objs.values()) { const want = !on || o === on ? 1 : 0.3; o.dim = o._d0 + (want - o._d0) * p; this._paint(o); if (o.board) o.board.face.emissiveIntensity = o === on ? 0.35 + 0.6 * (1 - f) / 0.7 : 0.35; } }, 'inout', null, null, () => { for (const o of this.objs.values()) o._d0 = o.dim; });
  }
  /* 標籤的引線要落在物體真正的表面上：外框頂面中心常常是空中（斜面、L 形、環、斜放的東西），
     所以從外框頂往下打一條射線，打到物體本身的位置才是錨點；打不到就從鏡頭往外框中心打。結果存在物件自己的座標裡，形狀變了才重算。 */
  /* 標籤指到的點：物體表面上「學生看得到」的點。從上往下打一格一格的射線找表面，再檢查從鏡頭看過去有沒有被別的物件擋住
     （例：基板中央被上面的閘極蓋住，就改指基板露出來的地方）；鏡頭或場景在變，每秒重算一次 */
  _surfaceAnchor(o, bb) {
    const key = o.key + '|' + o.root.scale.toArray().join(',');
    const old = o._anc && o._anc.key === key ? o._anc.local.clone().applyMatrix4(o.root.matrixWorld) : null;
    if (old && this.time - o._anc.t < 1) return old;
    const meshes = []; o.root.traverse(x => { if (x.isMesh && x.visible !== false) meshes.push(x); });
    const others = []; for (const p of this.objs.values()) { if (p === o || p.zone !== o.zone || !SOLID.has(p.kind) || !p.root.visible || p.opacity < 0.3) continue; p.root.traverse(x => { if (x.isMesh && x.visible !== false) others.push(x); }); }
    const cam = this.camera.position, rc = new T.Raycaster(), c = bb.getCenter(new T.Vector3());
    const seen = (pt) => { if (!others.length) return true; const d = pt.clone().sub(cam), L = d.length(); rc.set(cam, d.divideScalar(L)); rc.far = L - 0.005; const h = rc.intersectObjects(others, false)[0]; rc.far = Infinity; return !h; };
    if (old && seen(old)) { o._anc.t = this.time; return old; }   // 原本的點還看得到就不動，標籤不亂跳
    const F = [0.5, 0.32, 0.68, 0.16, 0.84]; let first = null, pick = null;
    for (const fx of F) { for (const fz of F) { rc.set(new T.Vector3(bb.min.x + (bb.max.x - bb.min.x) * fx, bb.max.y + 0.05, bb.min.z + (bb.max.z - bb.min.z) * fz), new T.Vector3(0, -1, 0));
      const h = rc.intersectObjects(meshes, false)[0]; if (!h) continue; if (!first) first = h.point; if (seen(h.point)) { pick = h.point; break; } } if (pick) break; }
    if (!pick) { rc.set(cam.clone(), c.clone().sub(cam).normalize()); const h = rc.intersectObjects(meshes, false)[0]; if (h && seen(h.point)) pick = h.point; }
    const w = pick || first || new T.Vector3(c.x, bb.max.y, c.z);
    o._anc = { key, t: this.time, local: w.clone().applyMatrix4(o.root.matrixWorld.clone().invert()) }; return w;
  }
  /* 畫面上看板的字、圖表佔的位置（螢幕座標）：引線標籤要避開，不能壓在看板的字上 */
  _boardTextRects(W, H) { const out = [];
    for (const o of this.objs.values()) { const B = o.board; if (!B || !B.fit || !B.root || o.opacity < 0.3 || !o.root.visible) continue; B.root.updateMatrixWorld(true);
      B.items.forEach((it, i) => { const f = B.fit[i]; if (!it || !f || !f.b || /^(line|arrow|rect|wire|dot|path|svg|circle)$/.test(it.t) || (+(it.k) || 0) > B.stepTo) return;
        let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity, ok = true;
        for (const [bx0, by0] of [[f.b[0], f.b[1]], [f.b[2], f.b[1]], [f.b[0], f.b[3]], [f.b[2], f.b[3]]]) { let bx = bx0, by = by0; if (B.crop) { bx = (bx - B.crop.x0) * B.crop.s; by = (by - B.crop.y0) * B.crop.s; }
          const q = B.root.localToWorld(new T.Vector3((bx / 100 - 0.5) * B.w, B.h - by / 100 * B.w, 0.012)).project(this.camera); if (q.z > 1) { ok = false; break; } const x = (q.x + 1) / 2 * W, y = (1 - q.y) / 2 * H; xs = Math.min(xs, x); xe = Math.max(xe, x); ys = Math.min(ys, y); ye = Math.max(ye, y); }
        if (ok && xe > 0 && xs < W && ye > 0 && ys < H) out.push({ x0: xs, x1: xe, y0: ys, y1: ye }); }); }
    return out; }
  _unlabel(id) { for (const L of this.overlay.labels) if (L.id === String(id) || L.id.endsWith('/' + id)) L.end = Math.min(L.end, this.time); }
  _play(list, a) {
    const objs = list.map(id => this._get(id)).filter(Boolean); if (!objs.length) { this._issue('放手：找不到物件「' + list.join('、') + '」'); return; }
    const per = (k) => { const v = a[k]; if (v == null) return null; if (Array.isArray(v)) { const m = {}; objs.forEach(o => m[o.id] = v); return m; } if (typeof v === 'object') return v; const m = {}; objs.forEach(o => m[o.id] = v); return m; };
    const opt = { v: per('v'), w: per('w'), mu: per('mu'), slow: a.slow, dur: a.dur };
    const start = () => { for (const o of objs) { this.sims = this.sims.filter(x => x.o !== o); if (o.phys) o.phys.finish(); }
      let run; try { run = new PhysicsRun(this, objs.map(o => o.id), opt); } catch (e) { this._issue('物理模擬失敗：' + e.message); return; }
      this.sims.push({ o: objs[0], ids: new Set(objs.map(o => o.id)), t0: this.time, dur: 1e9, step: (dt) => run.step(dt), run }); };
    if (physicsReady()) start(); else loadPhysics().then(start, (e) => this._issue('物理引擎載入失敗：' + e.message));
  }
  _simSwing(o, a) {
    if (!o) return; const pv = V(a.pivot) || o.root.position.clone().add(new T.Vector3(0, 0.4, 0)); const L = Math.max(0.02, pv.distanceTo(o.root.position)); const amp = (isNum(a.amp) ? a.amp : 20) * DEG, w = Math.sqrt(G / L), slow = isNum(a.slow) ? a.slow : 1;
    const az = isNum(a.yaw) ? a.yaw * DEG : 0; o.support = null; o.pivot = pv;
    this.sims.push({ o, t0: this.time, dur: isNum(a.dur) ? a.dur : 1e9, step: (dt, t) => { const th = amp * Math.cos(w * t * slow); o.root.position.set(pv.x + Math.sin(th) * L * Math.cos(az), pv.y - Math.cos(th) * L - (o.cy || 0), pv.z + Math.sin(th) * L * Math.sin(az)); } });
  }
  _simOsc(o, a) {
    if (!o) return; const ax = (V(a.axis) || new T.Vector3(1, 0, 0)).normalize(), A = isNum(a.amp) ? a.amp : 0.08, T0 = isNum(a.period) ? a.period : 1.2, p0 = o.root.position.clone();
    this.sims.push({ o, t0: this.time, dur: isNum(a.dur) ? a.dur : 1e9, step: (dt, t) => { o.root.position.copy(p0).addScaledVector(ax, A * Math.sin(2 * Math.PI * t / T0)); } });
  }
  _simOrbit(o, a) {
    if (!o) return; o._around = a.around != null && typeof a.around === 'string' ? String(a.around) : null; const c = a.around ? this._resolveLook(a.around).sub(this._origin(o)) : V(a.center) || new T.Vector3(); const p0 = o.root.position.clone(); const r = isNum(a.r) ? a.r : Math.max(0.05, Math.hypot(p0.x - c.x, p0.z - c.z)); const per = isNum(a.period) ? a.period : 6; let ang = Math.atan2(p0.z - c.z, p0.x - c.x);
    { const bb = this._box(o), Z0 = this._origin(o); o._range = new T.Box3(new T.Vector3(c.x - r + Z0.x - (bb.max.x - bb.min.x) / 2, bb.min.y, c.z - r + Z0.z - (bb.max.z - bb.min.z) / 2), new T.Vector3(c.x + r + Z0.x + (bb.max.x - bb.min.x) / 2, bb.max.y, c.z + r + Z0.z + (bb.max.z - bb.min.z) / 2)); }
    o.support = null; this.sims.push({ o, t0: this.time, dur: isNum(a.dur) ? a.dur : 1e9, step: (dt) => { ang += 2 * Math.PI * dt / per; o.root.position.set(c.x + Math.cos(ang) * r, p0.y, c.z + Math.sin(ang) * r); } });
  }

  /* 受力：方向與大小由引擎依物理算，箭頭從物體表面伸出（不穿模）；靜止物體自動檢查合力是否為零 */
  _forceVec(f) {
    const o = this._get((f.on)); if (!o) return null;
    const m = o.mass, sp = o.support, th = sp ? sp.th : 0;
    let n = new T.Vector3(0, 1, 0), down = new T.Vector3(1, 0, 0);
    if (sp && sp.ramp) { const q = sp.sup.root.quaternion; n = new T.Vector3(-Math.sin(th), Math.cos(th), 0).applyQuaternion(q); down = new T.Vector3(-Math.cos(th), -Math.sin(th), 0).applyQuaternion(q); }
    const N = m * G * Math.cos(th);
    switch (f.kind) {
      case 'gravity': case 'weight': return new T.Vector3(0, -m * G, 0);
      case 'normal': return sp ? n.multiplyScalar(isNum(f.mag) ? f.mag : N) : null;
      case 'friction': {
        if (!sp || !sp.ramp) return isNum(f.mag) && f.dir ? V(f.dir).normalize().multiplyScalar(f.mag) : null;
        const mu = isNum(f.mu) ? f.mu : (isNum(o.spec.mu) ? o.spec.mu : null);
        if (o.moving && mu != null) return down.clone().multiplyScalar(-mu * N);
        const need = m * G * Math.sin(th); if (mu != null && need > mu * N + 1e-6) this._issue('「' + o.id + '」μ=' + mu + ' 不夠：靜摩擦撐不住，會下滑');
        return down.clone().multiplyScalar(-(isNum(f.mag) ? f.mag : need));
      }
      case 'tension': { const to = this._resolveLook(f.to) || (V(f.to) && V(f.to).add(this._origin(o))); if (!to) return null; return to.sub(this._center(o)).normalize().multiplyScalar(isNum(f.mag) ? f.mag : m * G); }
      default: { const d = V(f.dir) || new T.Vector3(1, 0, 0); return d.normalize().multiplyScalar(isNum(f.mag) ? f.mag : m * G); }
    }
  }
  _updateForces() {
    const byObj = new Map();
    for (const o of this.objs.values()) {
      if (o.kind !== 'force') continue; const tgt = this._get((o.force.on)); const F = this._forceVec(o.force);
      if (!tgt || !F) { o.arrow.visible = false; continue; }
      const c = this._center(tgt), dir = F.clone().normalize();
      // 從物體表面出發：用物體自己的方向算出射距離
      const inv = tgt.root.quaternion.clone().invert(), dl = dir.clone().applyQuaternion(inv), h = tgt.half || new T.Vector3(0.05, 0.05, 0.05);
      let exit = tgt.round ? h.x : Math.min(...['x', 'y', 'z'].map(k => Math.abs(dl[k]) > 1e-4 ? h[k] / Math.abs(dl[k]) : 1e9));
      const ref = Math.max(h.x, h.y, h.z) * 2.2 + 0.05, L = clamp(F.length() / (tgt.mass * G), 0.2, 3) * ref;
      const a = c.clone().addScaledVector(dir, exit + 0.006), b = a.clone().addScaledVector(dir, L);
      const OZ = this._origin(o); this._setArrow(o.arrow, a.sub(OZ), b.sub(OZ), o.spec.r || clamp(ref * 0.035, 0.004, 0.04)); o.root.position.set(0, 0, 0); o.root.quaternion.identity();
      if (o.opacity > 0.5) { if (!byObj.has(tgt)) byObj.set(tgt, []); byObj.get(tgt).push(F); }
    }
    for (const [o, list] of byObj) {
      if (o.moving || this.sims.some(s => s.o === o)) continue;
      const sum = list.reduce((s, F) => s.add(F), new T.Vector3());
      const hasG = [...this.objs.values()].some(f => f.kind === 'force' && String(f.force.on) === o.id && /gravity|weight/.test(f.force.kind) && f.opacity > 0.5);
      if (hasG && list.length >= 3 && sum.length() > 0.06 * o.mass * G) this._issue('「' + o.id + '」靜止但畫出的力合力不為零（' + sum.length().toFixed(1) + ' N），少畫了力？');
    }
  }
  /* 物件的接頭：盒子六個面的中心（電池正負極、電阻兩腳都落在這些點上或附近），往外留一點點 */
  _ports(o) { const b = this._box(o), c = b.getCenter(new T.Vector3()), h = b.getSize(new T.Vector3()).multiplyScalar(0.5);
    return [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]].map(d => { const v = new T.Vector3(...d); return { p: c.clone().add(new T.Vector3(v.x * h.x, v.y * h.y, v.z * h.z)), n: v }; }).filter(q => q.n.y >= 0); }
  _updateWire(o) {
    // through 可以是物件 id（引擎自己挑朝向下一個元件的面）或「id.部位」（接在說明書上的那個接點）
    const refs = o.wire.thr.map(r => { const ob = this._get(r); const dot = r.indexOf('.'); const part = ob && dot > 0 && !this.objs.has(this.zone + '/' + r) && ob.id !== r ? r.slice(dot + 1) : null; return ob ? { ob, part } : null; }).filter(Boolean);
    if (refs.length < 2) { if (!o._wErr && this._bt > 3) { o._wErr = 1; this._issue('導線「' + o.id + '」找不到要接的元件：' + o.wire.thr.join('、')); } return; }
    if (refs.some(r => r.ob.spec && r.ob.spec.find && !r.ob._ready)) return;   // 素材還在載入，等它好了再接（接點要等模型載完才知道）
    const boxes = refs.map(r => this._box(r.ob));
    /* 走線要繞開的東西（出現、淡入、移動）一變就重拉：不然淡入中的元件會被當成不存在，線從它中間穿過 */
    if (this._obsT !== this.time) { this._obsT = this.time; let h = ''; for (const p of this.objs.values()) if (SOLID.has(p.kind) && !p.board && p.root.visible && p.opacity >= 0.05) { const b = this._boxFast(p); h += p.id + b.min.toArray().concat(b.max.toArray()).map(v => v.toFixed(3)).join() + ';'; } this._obsSig = h; }
    const key = boxes.map(b => b.min.toArray().concat(b.max.toArray()).map(v => v.toFixed(3)).join()).join('|') + '#' + this._obsSig; if (key === o._lk) return; o._lk = key;
    const OZ = this._origin(o), pairs = []; for (let i = 0; i < refs.length - 1; i++) pairs.push([i, i + 1]); if (o.wire.close && refs.length > 2) pairs.push([refs.length - 1, 0]);
    const used = refs.map(() => new Set()), size = boxes.reduce((a, b) => a + b.getSize(new T.Vector3()).length(), 0) / boxes.length, R = o.wire.r || clamp(size * 0.018, 0.0007, 0.006);
    const C = boxes.reduce((a, b) => a.add(b.getCenter(new T.Vector3())), new T.Vector3()).multiplyScalar(1 / boxes.length);
    const outw = (v) => { const d = new T.Vector3(v.x - C.x, 0, v.z - C.z); return d.lengthSq() > 1e-8 ? d.normalize() : new T.Vector3(); };
    const pick = (i, toward) => {
      const r = refs[i];
      if (r.part) { const p = this._partPoint(r.ob, r.part); if (p) { const c = boxes[i].getCenter(new T.Vector3()), n = p.clone().sub(c); n.y = Math.max(n.y, 0); if (n.lengthSq() < 1e-10) n.set(0, 1, 0); n.normalize(); if (p.y <= boxes[i].min.y + 1e-4) n.set(Math.sign(toward.x - p.x) || 1, 0, 0); return { p, n }; } if (!o._pErr) { o._pErr = 1; this._issue('導線「' + o.id + '」：「' + r.ob.id + '」沒有「' + r.part + '」這個接點'); } }
      const ps = this._ports(r.ob), oc = outw(boxes[i].getCenter(new T.Vector3())); let best = null, bd = Infinity;
      ps.forEach((q, k) => { if (used[i].has(k)) return; const d = q.p.distanceTo(toward) - (o.wire.close ? q.n.dot(oc) * size * 0.25 : 0) + (q.n.y > 0 ? size * 0.15 : 0); if (d < bd) { bd = d; best = k; } });
      if (best == null) best = 0; used[i].add(best); return ps[best]; };
    o.root.clear(); o.root.position.set(0, 0, 0); o.root.quaternion.identity(); const all = []; o.wire.R = R; if (this._wireSegs) this._wireSegs.delete(o);
    for (const [i, j] of pairs) {
      if (refs[i].ob === refs[j].ob) { // 同一個元件的兩個接點：電流從元件裡穿過，不畫線，只把路徑接上（流動粒子會穿過元件）
        const P = refs[i].part ? this._partPoint(refs[i].ob, refs[i].part) : null, Q = refs[j].part ? this._partPoint(refs[j].ob, refs[j].part) : null;
        if (P && Q) { const cc = boxes[i].getCenter(new T.Vector3()); for (const v of [P, cc, Q]) all.push(v.clone()); } continue; }
      const ci = boxes[i].getCenter(new T.Vector3()), cj = boxes[j].getCenter(new T.Vector3());
      const A = pick(i, cj), B = pick(j, ci), out = size * 0.12;
      const A1 = A.p.clone().addScaledVector(A.n, out), B1 = B.p.clone().addScaledVector(B.n, out);
      /* 直角走線（像麵包板、實驗桌上的接線）：從接腳伸出去之後只走橫平豎直，先試「先 x 後 z」「先 z 後 x」，
         再試中間轉兩次彎；都會撞到其他元件就整條抬高從上面跨過去。轉角做小圓角，跟已經拉好的導線重疊就平移錯開 */
      const pts = this._routeOrtho(o, A, A1, B, B1, R, out, boxes[i], boxes[j]);
      const cp = new T.CurvePath(); for (let k = 0; k < pts.length - 1; k++) { const P0 = pts[k], P1 = pts[k + 1]; if (P0.distanceTo(P1) < 1e-6) continue; cp.add(new T.LineCurve3(P0.clone().sub(OZ), P1.clone().sub(OZ))); }
      if (!cp.curves.length) continue;
      const m = new T.Mesh(new T.TubeGeometry(cp, Math.max(24, cp.curves.length * 12), R, 10, false), o.linkMat); m.castShadow = true; o.root.add(m);
      for (let k = 0; k <= 32; k++) { if (k === 0 && all.length) continue; all.push(cp.getPointAt(k / 32).add(OZ)); }
    }
    o.pathPts = all;
  }
  /* 兩段水平直線（同一高度、一條沿 x 一條沿 z）在中間交叉：回傳交叉點 */
  _segCross(P, Q, U, V, R) {
    if (Math.abs(P.y - Q.y) > 1e-6 || Math.abs(U.y - V.y) > 1e-6 || Math.abs(P.y - U.y) > R * 2) return null;
    const px = Math.abs(P.z - Q.z) < 1e-6, ux = Math.abs(U.z - V.z) < 1e-6, pz = Math.abs(P.x - Q.x) < 1e-6, uz = Math.abs(U.x - V.x) < 1e-6;
    let x, z; if (px && uz) { x = U.x; z = P.z; if (!(x > Math.min(P.x, Q.x) + R && x < Math.max(P.x, Q.x) - R && z > Math.min(U.z, V.z) + R && z < Math.max(U.z, V.z) - R)) return null; }
    else if (pz && ux) { x = P.x; z = U.z; if (!(z > Math.min(P.z, Q.z) + R && z < Math.max(P.z, Q.z) - R && x > Math.min(U.x, V.x) + R && x < Math.max(U.x, V.x) - R)) return null; }
    else return null; return new T.Vector3(x, P.y, z);
  }
  /* 直角走線：回傳世界座標折線（含小圓角取樣點）。障礙＝同場景裡比走線高度高的實心物件（桌子、底板這種在下面的不算） */
  _routeOrtho(w, A, A1, B, B1, R, out, bA, bB) {
    const zn = w.zone && w.zone.name, h0 = Math.max(A1.y, B1.y), obs = [];
    for (const p of this.objs.values()) { if (!SOLID.has(p.kind) || p.board || (zn && p.zone && p.zone.name !== zn) || !p.root.visible || p.opacity < 0.05) continue; const b = this._box(p); if (b.max.y <= Math.min(A1.y, B1.y) + R * 0.5) continue; /* 在最低那層走線底下的（桌子、底板）不算障礙 */ obs.push(b.expandByScalar(R * 1.5)); }
    const busy = this._wireSegs = this._wireSegs || new Map(); for (const [k] of busy) if (!this.objs.has(k.fk) || k.dead) busy.delete(k);
    const others = [...busy.entries()].filter(([k]) => k !== w).flatMap(([, v]) => v);
    const clear = (P, Q, skip) => { const bb = new T.Box3().setFromPoints([P, Q]).expandByScalar(R * 0.9); return !obs.some(b => !skip.includes(b) && b.intersectsBox(bb)); };
    const near = (P, Q) => others.some(([U, V]) => { const d = (a, b) => Math.abs(a - b) < R * 2.6; if (d(P.y, U.y) && d(Q.y, V.y)) { if (d(P.x, Q.x) && d(U.x, V.x) && d(P.x, U.x)) return Math.min(Math.max(P.z, Q.z), Math.max(U.z, V.z)) - Math.max(Math.min(P.z, Q.z), Math.min(U.z, V.z)) > R; if (d(P.z, Q.z) && d(U.z, V.z) && d(P.z, U.z)) return Math.min(Math.max(P.x, Q.x), Math.max(U.x, V.x)) - Math.max(Math.min(P.x, Q.x), Math.min(U.x, V.x)) > R; } return false; });
    const ownA = obs.find(b => b.containsPoint(A.p)), ownB = obs.find(b => b.containsPoint(B.p)), inA = obs.filter(b => b.distanceToPoint(A1) < R), inB = obs.filter(b => b.distanceToPoint(B1) < R);   /* 伸出去的那一小段起點還在外框裡，只有那一段不算撞 */
    const tryPath = (mid) => { const P = [A1, ...mid, B1].filter((v, k, arr) => k === 0 || v.distanceTo(arr[k - 1]) > 1e-7); for (let k = 0; k < P.length - 1; k++) if (!clear(P[k], P[k + 1], k === 0 ? inA : k === P.length - 2 ? inB : [])) return null; return P; };
    const H = (v, y) => new T.Vector3(v.x, y, v.z);
    /* 候選路線：走線高度（兩個接點較低的、較高的那一層）×從元件側面先出來的方向（接腳在元件頂上時，要先橫移出元件外框再往下）×轉彎方式，
       全部檢查不撞到東西、不跟別的導線重疊，挑最短的（往上爬的長度加倍計，越貼桌面越好） */
    const exits = (E, E1, own) => { const r = [[]]; if (!own) return r; for (const [ax, sg] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) { const v = E1.clone(); v[ax] = sg > 0 ? own.max[ax] + R : own.min[ax] - R; r.push([v]); } return r; };
    const hs = [...new Set([Math.min(A1.y, B1.y), Math.max(A1.y, B1.y)].map(v => +v.toFixed(5)))];
    let best = null, bestL = Infinity;
    /* 平面上的直角尋路（A*，格子大小跟導線粗細走）：障礙是那個高度上的元件外框，已經拉好的導線不能並排疊在一起、交叉要多付代價（交叉處之後會拱起跨過），轉彎也要付代價，
       所以會自己繞到元件外圈、走整齊的矩形，而不是只會 L 形 */
    const grid = (h, a, b) => {
      const ob = obs.filter(x => x.min.y <= h + R && x.max.y >= h - R), lo = new T.Vector3(Math.min(a.x, b.x), 0, Math.min(a.z, b.z)), hi = new T.Vector3(Math.max(a.x, b.x), 0, Math.max(a.z, b.z));
      for (const x of ob) { lo.x = Math.min(lo.x, x.min.x); lo.z = Math.min(lo.z, x.min.z); hi.x = Math.max(hi.x, x.max.x); hi.z = Math.max(hi.z, x.max.z); }
      const pad = Math.max(R * 8, 0.01); lo.x -= pad; lo.z -= pad; hi.x += pad; hi.z += pad;
      const cs = Math.max(R * 2.2, Math.max(hi.x - lo.x, hi.z - lo.z) / 180), nx = Math.ceil((hi.x - lo.x) / cs) + 1, nz = Math.ceil((hi.z - lo.z) / cs) + 1;
      const I = (x) => Math.max(0, Math.min(nx - 1, Math.round((x - lo.x) / cs))), K = (z) => Math.max(0, Math.min(nz - 1, Math.round((z - lo.z) / cs)));
      const blk = new Uint8Array(nx * nz), wire = new Uint8Array(nx * nz);
      for (const x of ob) for (let i = I(x.min.x); i <= I(x.max.x); i++) for (let k = K(x.min.z); k <= K(x.max.z); k++) blk[k * nx + i] = 1;
      for (const [U, V] of others) { if (Math.abs(U.y - h) > R * 2 || Math.abs(V.y - h) > R * 2) continue; const dirx = Math.abs(U.z - V.z) < 1e-6; for (let i = Math.min(I(U.x), I(V.x)); i <= Math.max(I(U.x), I(V.x)); i++) for (let k = Math.min(K(U.z), K(V.z)); k <= Math.max(K(U.z), K(V.z)); k++) wire[k * nx + i] |= dirx ? 1 : 2; }
      const s0 = K(a.z) * nx + I(a.x), g0 = K(b.z) * nx + I(b.x);
      /* 接點就在元件旁邊：起點、終點附近一小圈（伸出去那段的長度）不算障礙，才走得出來 */
      const fr = Math.max(1, Math.ceil(out / cs) + 1); for (const c of [s0, g0]) { const ci = c % nx, ck = (c - ci) / nx; for (let di = -fr; di <= fr; di++) for (let dk = -fr; dk <= fr; dk++) { const i = ci + di, k = ck + dk; if (i >= 0 && k >= 0 && i < nx && k < nz && Math.abs(di) + Math.abs(dk) <= fr) blk[k * nx + i] = 0; } }
      /* 狀態＝格子×方向（0 x、1 z），代價：一步 1、轉彎 4、跨過導線 10、沿著導線走（並排疊在一起）不行 */
      const N = nx * nz, dist = new Float64Array(N * 2).fill(Infinity), prev = new Int32Array(N * 2).fill(-1), heap = [];
      const push = (st, d) => { heap.push([d + (Math.abs((st >> 1) % nx - (g0 % nx)) + Math.abs(Math.floor((st >> 1) / nx) - Math.floor(g0 / nx))), st]); let j = heap.length - 1; while (j > 0) { const q = (j - 1) >> 1; if (heap[q][0] <= heap[j][0]) break; [heap[q], heap[j]] = [heap[j], heap[q]]; j = q; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let j = 0; for (;;) { const l = 2 * j + 1, r = l + 1; let m = j; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === j) break; [heap[m], heap[j]] = [heap[j], heap[m]]; j = m; } } return top; };
      for (const dd of [0, 1]) { dist[s0 * 2 + dd] = 0; push(s0 * 2 + dd, 0); }
      let goal = -1, it = 0;
      while (heap.length && it++ < 400000) { const [, st] = pop(), c = st >> 1, dd = st & 1, d = dist[st]; if (c === g0) { goal = st; break; }
        const ci = c % nx, ck = (c - ci) / nx;
        for (const [di, dk, nd] of [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [0, -1, 1]]) { const ni = ci + di, nk = ck + dk; if (ni < 0 || nk < 0 || ni >= nx || nk >= nz) continue; const nc = nk * nx + ni; if (blk[nc]) continue;
          const wv = wire[nc]; if (wv & (nd === 0 ? 1 : 2) && nc !== g0) continue; const cost = d + 1 + (nd !== dd ? 4 : 0) + (wv ? 10 : 0), ns = nc * 2 + nd; if (cost < dist[ns]) { dist[ns] = cost; prev[ns] = st; push(ns, cost); } } }
      if (goal < 0) return null;
      const cells = []; for (let st = goal; st >= 0; st = prev[st]) cells.push(st >> 1); cells.reverse();
      const pts = cells.map(c => new T.Vector3(lo.x + (c % nx) * cs, h, lo.z + Math.floor(c / nx) * cs)); pts[0] = a.clone(); pts[pts.length - 1] = b.clone();
      /* 起終點對齊格子：第一段、最後一段保持直角 */
      if (pts.length > 2) { pts[1].x = Math.abs(pts[1].x - pts[2].x) < 1e-9 ? pts[1].x : pts[1].x; }
      const Q = [pts[0]]; for (let k = 1; k < pts.length - 1; k++) { const u = pts[k].clone().sub(Q[Q.length - 1]), v = pts[k + 1].clone().sub(pts[k]); if (u.lengthSq() < 1e-14) continue; u.normalize(); v.normalize(); if (u.dot(v) > 0.999) continue; Q.push(pts[k]); } Q.push(pts[pts.length - 1]);
      /* 格子取整會讓第一、最後一段微斜：補成直角 */
      const R2 = [Q[0]]; for (let k = 1; k < Q.length; k++) { const u = R2[R2.length - 1], v = Q[k]; if (Math.abs(u.x - v.x) > 1e-6 && Math.abs(u.z - v.z) > 1e-6) R2.push(k === 1 ? new T.Vector3(u.x, h, v.z) : new T.Vector3(v.x, h, u.z)); R2.push(v); }
      return { P: R2, c: dist[goal] };
    };
    for (const h of hs) { for (const ea of exits(A, A1, A1.y > h + 1e-6 ? ownA : null)) for (const eb of exits(B, B1, B1.y > h + 1e-6 ? ownB : null)) {
        const a0 = ea.length ? ea[0] : A1, b0 = eb.length ? eb[0] : B1, a = H(a0, h), b = H(b0, h);
        /* 垂直的那幾段（接點到走線高度）要先確定沒撞到東西 */
        const vert = [A1, ...ea, a].filter((v, k, arr) => k === 0 || v.distanceTo(arr[k - 1]) > 1e-7), vert2 = [b, ...eb.slice().reverse(), B1].filter((v, k, arr) => k === 0 || v.distanceTo(arr[k - 1]) > 1e-7);
        let ok = true; for (let k = 0; k < vert.length - 1; k++) if (!clear(vert[k], vert[k + 1], k === 0 ? inA : [])) ok = false; for (let k = 0; k < vert2.length - 1; k++) if (!clear(vert2[k], vert2[k + 1], k === vert2.length - 2 ? inB : [])) ok = false; if (!ok) continue;
        const g = grid(h, a, b); if (!g) continue; const L = g.c * 1 + (vert.length + vert2.length) * 2 + Math.abs(h - Math.min(A1.y, B1.y)) * 1000;
        if (L < bestL) { bestL = L; best = [...vert, ...g.P.slice(1, -1), ...vert2]; } }
      if (best) break; }
    if (!best) {   // 從上面跨過去：抬到所有障礙之上
      const top = Math.max(h0, ...obs.map(b => b.max.y)) + R * 3, a = H(A1, top), b = H(B1, top);
      best = [A1, a, new T.Vector3(b.x, top, a.z), b, B1]; }
    const P = [A.p, ...best, B.p].filter((v, k, arr) => k === 0 || v.distanceTo(arr[k - 1]) > 1e-6);
    /* 去掉共線的中間點，轉角做圓角 */
    const Q = [P[0]]; for (let k = 1; k < P.length - 1; k++) { const u = P[k].clone().sub(Q[Q.length - 1]).normalize(), v = P[k + 1].clone().sub(P[k]).normalize(); if (u.dot(v) > 0.9999) continue; Q.push(P[k]); } Q.push(P[P.length - 1]);
    const out2 = [Q[0]]; for (let k = 1; k < Q.length - 1; k++) { const r = Math.min(R * 3, Q[k].distanceTo(Q[k - 1]) / 2, Q[k].distanceTo(Q[k + 1]) / 2); const a = Q[k].clone().addScaledVector(Q[k - 1].clone().sub(Q[k]).normalize(), r), b = Q[k].clone().addScaledVector(Q[k + 1].clone().sub(Q[k]).normalize(), r), cv = new T.QuadraticBezierCurve3(a, Q[k], b); for (let t = 0; t <= 4; t++) out2.push(cv.getPoint(t / 4)); } out2.push(Q[Q.length - 1]);
    const segs = []; for (let k = 0; k < Q.length - 1; k++) segs.push([Q[k], Q[k + 1]]); busy.set(w, (busy.get(w) || []).concat(segs));
    /* 跟別的導線在同一高度交叉：這條在交叉處拱起來跨過去（不然看起來像接在一起＝短路） */
    const fin = [out2[0]]; for (let k = 1; k < out2.length; k++) { const P0 = out2[k - 1], P1 = out2[k], hits = [];
      for (const [U, V] of others) { const c = this._segCross(P0, P1, U, V, R); if (c) hits.push(c); }
      hits.sort((a, b) => a.distanceTo(P0) - b.distanceTo(P0)); const d = P1.clone().sub(P0), len = d.length(); d.normalize();
      for (const c of hits) { const t = c.clone().sub(P0).dot(d), r = R * 3.5; if (t < r || t > len - r) continue; const up = new T.Vector3(0, R * 3.2, 0);
        fin.push(P0.clone().addScaledVector(d, t - r), P0.clone().addScaledVector(d, t - r * 0.4).add(up), P0.clone().addScaledVector(d, t + r * 0.4).add(up), P0.clone().addScaledVector(d, t + r)); }
      fin.push(P1); }
    return fin;
  }
  /* 路徑物件（導線、管線、繩、曲線）上的一串世界座標點：給「沿路徑移動」與「流動粒子」用 */
  _pathPts(o) {
    if (o.wire) { this._updateWire(o); return o.pathPts && o.pathPts.length > 1 ? o.pathPts : null; }
    const OZ = this._origin(o);
    if (o.spec && Array.isArray(o.spec.pts) && o.spec.pts.length > 1) return o.spec.pts.map(V).filter(Boolean).map(v => v.add(OZ));
    if (!o.link && o.spec && o.spec.from != null && o.spec.to != null) { const ep = (v) => (typeof v === 'string' ? this._resolveLook(v) : (V(v) || null) && V(v).add(OZ)); const A = ep(o.spec.from), B = ep(o.spec.to); if (A && B) return [A, B]; }   // 箭頭、力這類有起點終點的東西也能當路徑（受力沿著箭頭傳）
    if (o.link) { const ep = (v) => (typeof v === 'string' ? this._resolveLook(v) : (V(v) || new T.Vector3()).add(OZ)); const A = ep(o.link.a), B = ep(o.link.b); return A && B ? [A, B] : null; }
    if (o.curve && o.curve.pts) return o.curve.pts.map(v => v.clone().add(OZ));
    return null;
  }
  /* 流動粒子：電子在導線裡跑、血液在血管裡流、水在管子裡流——一串小亮點沿路徑一直走 */
  _flow(pth, pts, a, dur) {
    const closed = !!(pth.wire && pth.wire.close), OZ = this._origin(pth); let cv = new T.CatmullRomCurve3(pts.map(v => v.clone().sub(OZ)), closed, 'centripetal'), seen = pth.pathPts;
    let L = cv.getLength(); const WR = pth.wire && pth.wire.R, n = Math.max(2, Math.min(60, +a.n || Math.round(L / (WR ? Math.max(0.012, WR * 7) : 0.03)))), r = +a.r || (WR ? WR * 1.15 : clamp(L / n * 0.12, 0.0015, 0.015));   // 點的密度跟大小依導線粗細：小電路不會變成一串大燈泡
    const id = a.id || (pth.id + '_flow'); const old = this._get(id); if (old && old.kind === 'flow') { old.dead = true; old.root.parent && old.root.parent.remove(old.root); this.objs.delete(old.fk); }
    const spec = { id, shape: 'flow' };
    const g = new T.Group(), m = makeMaterial('emissive', a.color && a.color !== 'accent' ? a.color : (a.color === 'accent' ? this.accent : '#4dabf7')), geo = new T.SphereGeometry(r, 14, 10), dots = [];
    for (let i = 0; i < n; i++) { const d = new T.Mesh(geo, m); g.add(d); dots.push(d); }
    const Z = pth.zone || this.zones.get(this.zone); Z.root.add(g);
    const f = { kind: 'flow', id, fk: (Z.name || this.zone) + '/' + id, root: g, mats: [m], opacity: 1, dim: 1, tint: 0, fadeIn: 1, zone: Z, spec, free: true, mass: 0 };
    this.objs.set(f.fk, f);
    let dir = a.dir === -1 || a.reverse ? -1 : 1, speed = +a.speed || 0.06; const total = a.loop === false ? dur : Math.max(dur, 600);
    /* 導線上的流動：方向與快慢每一格都照引擎解出來的電流（傳統電流方向；electron:true 畫電子流）——開關切換、電容充飽、電流變小，粒子就跟著停、變慢、反向；
       一直都算出 0（電橋平衡、開關沒關、二極體反接）才回報模型 */
    const wire = !!pth.wire, base = speed; let ph = 0, lastT = 0, everOn = false, told = false;
    if (wire) this._circuitTick(true);
    this.tween(0, total, (p) => { const t = p * total; if (pth.pathPts && pth.pathPts !== seen && pth.pathPts.length > 1) { seen = pth.pathPts; cv = new T.CatmullRomCurve3(seen.map(v => v.clone().sub(OZ)), closed, 'centripetal'); L = cv.getLength(); }   /* 導線重拉（繞開新出現的東西）時，流動的點跟著新路線 */
      let v = dir * speed; const wc = wire ? this._wireCurrent(pth) : null;
      if (wc) { const on = wc.I !== 0 && wc.rel > 0.02; g.visible = on; if (on) everOn = true; v = on ? Math.sign(wc.I) * (a.electron ? -1 : 1) * base * (0.15 + 0.85 * wc.rel) : 0; }
      if (wire && !everOn && !told && t > 3 && wc && !(this._cst && [...this._cst.vc.values(), ...this._cst.il.values()].some(x => Math.abs(x) > 1e-6)) && !this._switchLater()) { told = true; this._issue('flow：「' + pth.id + '」這段導線算出來沒有電流（例如電橋平衡、開關打開、二極體反接），已不顯示流動'); }
      ph += v * Math.max(0, t - lastT) / L; lastT = t;
      for (let i = 0; i < n; i++) { let q = ((i / n) + ph) % 1; if (q < 0) q += 1; dots[i].position.copy(cv.getPointAt(q)); } }, 'linear', f);
  }

  /* 管線、導線的兩端應該接在東西上：端點離所有實心物件都超過 1.5 公分就是懸空，回報模型（電路斷了就跟旁白不符） */
  _checkLoose(o) {
    const sp = o.spec || {}; const pts = (sp.pts || []).map(V).filter(Boolean); if (pts.length < 2) return; const OZ = this._origin(o);
    const ends = [pts[0], pts[pts.length - 1]].map(v => v.clone().add(OZ)); if (ends[0].distanceTo(ends[1]) < 0.005) return;
    /* 只有「一端接在電子元件上、另一端懸空」才是斷線；兩端都自由的管子是一般形狀（DNA 鏈、河流、軌跡），不用報 */
    const others = [...this.objs.values()].filter(p => p !== o && SOLID.has(p.kind) && p.zone === o.zone).map(p => ({ b: this._box(p).expandByScalar(0.015), elec: /resistor|capacitor|led|meter|battery|switch|transistor|ic|inductor|breadboard/.test(p.kitName || '') }));
    const touch = ends.map(e => others.filter(q => q.b.containsPoint(e)));
    const loose = touch.filter(t => !t.length).length, elec = touch.some(t => t.some(q => q.elec));
    if (loose && elec) this._issue('管線「' + o.id + '」有 ' + loose + ' 端懸空沒接到東西；要接元件、畫電路請改用 {"shape":"wire","through":[元件id…],"close":true}');
  }
  /* 連桿是剛體（長度不變）：連桿另一端接的物件如果寫了 slide（只能沿某方向滑：活塞、滑塊）或 pivot（繞軸擺：搖桿、四連桿），
     引擎每一格解出它該在的位置，曲柄一轉，滑塊、搖桿就被帶著動（曲柄滑塊、四連桿、活塞引擎，不分科目）。長度＝建立時兩端的距離，或寫 len */
  _linkSolve(o, A, B, ep) {
    const tid = typeof o.link.b === 'string' ? o.link.b.split('.')[0] : null, Tt = tid ? this._get(tid, o.zone && o.zone.name) : null; if (!Tt || Tt === o) return null; const ts = Tt.spec || {};
    if (ts.slide == null && ts.pivot == null) return null; if (o.link.L == null) o.link.L = isNum(o.spec && o.spec.len) ? +o.spec.len : A.distanceTo(B); const L = o.link.L;
    if (ts.slide != null) { const d = dirVec(ts.slide); if (!d) return null; const w = B.clone().sub(A), bq = w.dot(d), cq = w.lengthSq() - L * L, disc = bq * bq - cq;
      let sMove; if (disc < 0) { sMove = -bq; if (!o._lkWarn) { o._lkWarn = 1; this._issue('連桿「' + o.id + '」太短，搆不到「' + Tt.id + '」的滑動方向（長度 ' + L.toFixed(3) + '）'); } } else { const r = Math.sqrt(disc), s1 = -bq + r, s2 = -bq - r; sMove = Math.abs(s1) < Math.abs(s2) ? s1 : s2; }
      if (Math.abs(sMove) > 1e-7) { Tt.root.position.addScaledVector(d, sMove); Tt.root.updateMatrixWorld(true); } return ep(o.link.b); }
    const C = this._pivotL(Tt); if (!C) return null; const n = (dirVec(ts.pivotAxis || ts.hinge || 'z') || new T.Vector3(0, 0, 1)).normalize();
    const pl = (v) => v.clone().sub(C).addScaledVector(n, -v.clone().sub(C).dot(n)), q = pl(B), R = q.length(), a2 = pl(A), D = a2.length(); if (R < 1e-6 || D < 1e-6) return null;
    const u = a2.clone().divideScalar(D), v = new T.Vector3().crossVectors(n, u), x = (R * R - L * L + D * D) / (2 * D), h2 = R * R - x * x;
    if (h2 < 0) { if (!o._lkWarn) { o._lkWarn = 1; this._issue('連桿「' + o.id + '」的長度接不上「' + Tt.id + '」的擺動範圍'); } return null; }
    const h = Math.sqrt(h2), c1 = u.clone().multiplyScalar(x).addScaledVector(v, h), c2 = u.clone().multiplyScalar(x).addScaledVector(v, -h), qn = c1.distanceTo(q) < c2.distanceTo(q) ? c1 : c2;
    const ang = Math.atan2(new T.Vector3().crossVectors(q, qn).dot(n), q.dot(qn)); if (Math.abs(ang) > 1e-7) { Tt.root.position.sub(C).applyAxisAngle(n, ang).add(C); Tt.root.rotateOnWorldAxis(n, ang); Tt.root.updateMatrixWorld(true); }
    return ep(o.link.b);
  }
  _updateLinks() {
    for (const o of this.objs.values()) {
      if (o.wire) this._updateWire(o);
      if (o.looseCheck != null && (o.looseCheck -= 1 / 30) <= 0) { o.looseCheck = null; this._checkLoose(o); }
      if (o.link) {
        const OZ = this._origin(o), ep = (v) => (typeof v === 'string' || (Array.isArray(v) && typeof v[0] === 'string')) ? (this._resolveLook(v) || new T.Vector3()).sub(OZ) : (V(v) || new T.Vector3()); const A = ep(o.link.a); let B = ep(o.link.b);
        if (o.kind !== 'spring' && o.kind !== 'rope') B = this._linkSolve(o, A, B, ep) || B;
        if (o.kind === 'spring') { const key = A.toArray().map(x => x.toFixed(3)).join() + B.toArray().map(x => x.toFixed(3)).join(); if (key !== o._lk) { o._lk = key; o.root.clear(); const L = A.distanceTo(B), turns = o.link.turns, R = o.link.r; const pts = []; for (let i = 0; i <= turns * 24; i++) { const t = i / (turns * 24); const e = t < 0.05 || t > 0.95 ? 0 : 1; pts.push(new T.Vector3(Math.cos(t * turns * 2 * Math.PI) * R * e, t * L, Math.sin(t * turns * 2 * Math.PI) * R * e)); } const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * 24, o.link.wire, 8), o.linkMat); m.castShadow = true; o.root.add(m); o.root.position.copy(A); o.root.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); } }
        else { if (!o._rod) { o._rod = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 16), o.linkMat); o._rod.castShadow = true; o.root.add(o._rod); } const L = A.distanceTo(B); o._rod.scale.set(o.link.r, L, o.link.r); o.root.position.copy(A).lerp(B, 0.5); o.root.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); }
      }
      if (o.vec) { const OZ = this._origin(o), rl = (v) => typeof v === 'string' ? (this._resolveLook(v) || null) && this._resolveLook(v).sub(OZ) : V(v); const from = rl(o.vec.from) || new T.Vector3(); let to = rl(o.vec.to); if (!to) { const d = (V(o.vec.dir) || new T.Vector3(1, 0, 0)).normalize(); to = from.clone().addScaledVector(d, isNum(o.vec.len) ? o.vec.len : 0.2); } this._setArrow(o.arrow, from, to); }
      if (o.bar) { const tgt = o.bar.from != null ? this._get((o.bar.from)) : null; if (tgt) { const b = this._box(tgt), OZ = this._origin(o); o.root.position.set((b.min.x + b.max.x) / 2 - OZ.x, b.max.y - OZ.y, (b.min.z + b.max.z) / 2 - OZ.z); } const hh = Math.max(1e-3, o.bar.h * o.bar.k); o.bar.mesh.scale.y = hh; o.bar.mesh.position.y = hh / 2; }
      if (o.curve) { const idx = o.curve.mesh.geometry.index; const n = idx ? idx.count : o.curve.mesh.geometry.attributes.position.count; o.curve.mesh.geometry.setDrawRange(0, Math.floor(n * o.curve.k / 6) * 6); }
    }
  }

  /* ---------------- 每一格 ---------------- */
  /* 測試用：固定時間步進（不靠螢幕更新），只在最後一格畫出來 */
  advance(sec, fps = 30) { const n = Math.max(1, Math.round(sec * fps)); for (let i = 0; i < n; i++) this._frame(1 / fps, i === n - 1); }
  _frame(fixed, draw = true) {
    let dt; if (fixed) dt = fixed; else { const now = performance.now(); dt = Math.min(0.1, (now - this._last) / 1000); this._last = now; if (document.hidden) return; }
    this.time += dt;
    // 段落推進：前一段結束（且語音念完）才接下一段；還沒寫完就等（鏡頭照樣微動）
    const ready = (i) => !this.gate || this.gate(this.beats[i], i) !== false;
    if (this.bi < 0 && this.beats[0]) { if (ready(0)) this._startBeat(0); }
    else if (this.bi >= 0 && this.time >= this.beatEnd && !this._speechWait) {
      if (this.beats[this.bi + 1]) { if (ready(this.bi + 1)) this._startBeat(this.bi + 1); }
      else if (this.final && !this._ended) { this._ended = true; if (this.onBeatDone && this.beats[this.bi]) try { this.onBeatDone(this.beats[this.bi], this.bi); } catch (e) {} if (this.onEnd) this.onEnd(); }
    }
    // 補間
    const keep = [];
    for (const tw of this.tweens) {
      if (tw.dead) continue; if (this.time < tw.t0) { keep.push(tw); continue; }
      if (!tw.started) { tw.started = true; if (tw.start) tw.start(); }
      const p = clamp((this.time - tw.t0) / tw.dur, 0, 1); tw.fn(tw.ease(p));
      if (p >= 1) { if (tw.done) tw.done(); } else keep.push(tw);
    }
    this.tweens = keep.concat(this.tweens.filter(t => !keep.includes(t) && !t.started && t.t0 > this.time && false));
    this.sims = this.sims.filter(s => { const t = this.time - s.t0; if (t > s.dur) return false; return !s.step(dt, t); });
    this._carryRiders(); this._driveGears(); this._guardSolids(); this._follow();
    this._updateLinks(); this._updateForces(); this._circuitTick();
    this.set.update(dt, this.cam.look.x); this._keepFramed(dt); this._drift(dt); this._applyCam(); this._camCollide(dt);
    { const F = this.scene.fog; if (F && F.isFog) { if (this._fogObj !== F) { this._fogObj = F; this._fog0 = [F.near, F.far]; } const hc = Math.max(0, this.cam.pos.y - 1.5); F.near = this._fog0[0] + hc * 0.9; F.far = this._fog0[1] + hc * 2.2; } }   // 霧跟著高度退遠：高空看得到整片大地，降到桌面高度恢復原本的景深感
    // 影子跟著鏡頭看的地方（陰影貼圖只涵蓋目前場景，省解析度）
    const L = this.cam.look, k = this.set.scale; this.sun.target.position.copy(L); this.sun.position.set(L.x + this.set.sun[0] * k * 0.6, this.set.sun[1] * k * 0.6, L.z + this.set.sun[2] * k * 0.6);
    this._updateBoards(dt);
    if (!draw) return;
    this._render();
    this._drawOverlay();
    this._perf.push(dt); if (this._perf.length > 90) { const avg = this._perf.reduce((a, b) => a + b, 0) / this._perf.length; this._perf = []; this.fps = 1 / avg; if (this.opts.autoQuality !== false && avg > 0.034 && this.quality !== 'low') this.setQuality(this.quality === 'high' ? 'mid' : 'low'); }
  }
  /* 物件說明書（生成前查）：把要用的素材先真的載進來（之後場景直接用快取），量尺寸、找部位，拍一張小縮圖。
     縮圖固定從前方偏右上看：x 往右、y 往上、+z 朝向鏡頭。 */
  async inspect(q, opt = {}) {
    const r = await find3D(String(q || '')); if (!r) return { find: q, found: false, alternatives: (await find3DList(q, 3)).map(x => x.id + ' ' + x.name) };
    const mats = [], mat = (n, c) => { const m = makeMaterial(n, c); mats.push(m); return m; };
    let g;
    try {
      if (r.kit) { g = buildKit(KIT[r.kit], mat, opt); const bb = new T.Box3().setFromObject(g), sz = bb.getSize(new T.Vector3()); if (opt.h) g.scale.setScalar(+opt.h / Math.max(1e-6, sz.y)); }
      else { const src = await Promise.race([loadGLTF(r.url), new Promise((_, rej) => setTimeout(() => rej(new Error('載入超過 8 秒')), 8000))]); g = cloneScene(src); g.scale.set(1, 1, 1); g.position.set(0, 0, 0); const bb = new T.Box3().setFromObject(g), sz = bb.getSize(new T.Vector3()); g.scale.setScalar((+opt.h || r.h || 0.3) / Math.max(1e-6, sz.y)); }
    } catch (e) { return { find: q, found: true, id: r.id, name: r.name, error: '載入失敗：' + e.message }; }
    const bb = new T.Box3().setFromObject(g); g.position.sub(new T.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2));
    const holder = new T.Group(); holder.add(g); const fake = { root: holder, id: 'x' };
    const sh = this._sheet(fake);
    // 縮圖
    let img = null;
    try {
      const sc = new T.Scene(); sc.background = new T.Color('#d9dde3'); sc.environment = this.scene.environment; sc.add(holder);
      const hl = new T.HemisphereLight('#ffffff', '#666666', 1.2); sc.add(hl); const dl = new T.DirectionalLight('#ffffff', 1.5); dl.position.set(1, 2, 2); sc.add(dl);
      const b2 = new T.Box3().setFromObject(holder), c = b2.getCenter(new T.Vector3()), rad = b2.getSize(new T.Vector3()).length() / 2 || 0.1;
      const cam = new T.PerspectiveCamera(35, this.W / this.H, rad / 50, rad * 50), dir = new T.Vector3(0.45, 0.4, 1).normalize();
      cam.position.copy(c).addScaledVector(dir, rad / Math.sin(17.5 * DEG) * 1.0); cam.lookAt(c); cam.updateProjectionMatrix();
      const tm = this.renderer.toneMapping; this.renderer.render(sc, cam);
      const src = this.renderer.domElement, S = Math.min(src.width, src.height), cv = document.createElement('canvas'); cv.width = cv.height = 144; cv.getContext('2d').drawImage(src, (src.width - S) / 2, (src.height - S) / 2, S, S, 0, 0, 144, 144); img = cv.toDataURL('image/jpeg', 0.75);
      this.renderer.toneMapping = tm; this._render();
    } catch (e) { img = null; }
    mats.forEach(m => m.dispose && m.dispose());
    const alts = (await find3DList(q, 4)).filter(x => x.id !== r.id).slice(0, 3).map(x => '@' + x.id + ' ' + x.name);
    const out = { find: q, found: true, id: r.id, name: r.name, alternatives: alts, size_cm: sh.size_cm, long_axis: sh.long_axis, parts: sh.parts, img };
    out.orient = '長軸預設沿 ' + sh.long_axis + '（正端＝說明書上 ' + sh.long_axis + ' 值較大的那端）；要改方向寫 axis:"+x"/"-x"/"+z"/"-z"/"+y"，引擎依真實外形自己轉並貼地，不用自己算 rot';
    if (r.note) out.note = r.note; return out;
  }
  /* 給模型看的截圖：從斜上方取一個包住這個場景所有東西的全景，畫一次、縮成小 JPEG（只在檢查時用，不影響畫面） */
  snapshot(w = 512) {
    const vis = [...this.objs.values()].filter(o => (SOLID.has(o.kind) || o.wire || o.link || o.arrow) && o.root.visible && o.opacity > 0.3 && (!o.zone || o.zone.name === this.zone));
    if (!vis.length) return null;
    const ids = vis.map(o => o.id), look = this._resolveLook(ids); if (!look) return null;
    const yaw = 25 * DEG, pit = 32 * DEG, dir = new T.Vector3(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit));
    const cam = this.camera.clone(); cam.fov = 40; cam.clearViewOffset(); const ut = this.uiTop, ub = this.uiBottom; this.uiTop = this.uiBottom = 0; const d = this._fitDist(ids, look, dir, 40, 'center', true) * 1.08; this.uiTop = ut; this.uiBottom = ub;
    cam.position.copy(look).addScaledVector(dir, d); cam.up.set(0, 1, 0); cam.lookAt(look); cam.aspect = this.W / this.H; cam.updateProjectionMatrix();
    const fz = this.scene.fog; this.scene.fog = null; this.renderer.render(this.scene, cam); this.scene.fog = fz;
    const src = this.renderer.domElement, h = Math.round(w * src.height / src.width), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(src, 0, 0, w, h); this._render(); return cv.toDataURL('image/jpeg', 0.72);
  }
  /* 學生此刻實際看到的畫面（3D＋標籤＋字幕層），給模型逐段檢查用 */
  viewShot(w = 384) {
    if (!this.renderer) return null; this._render(); const src = this.renderer.domElement, h = Math.round(w * src.height / src.width), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.drawImage(src, 0, 0, w, h); if (this.ov) { this._drawOv && this._drawOv(); g.drawImage(this.ov, 0, 0, w, h); } return cv;
  }
  _render() {
    const r = this.renderer, c = this.cam, bl = this.look && this.look.bloom;
    r.autoClear = true; r.setRenderTarget(null); r.render(this.scene, this.camera);
    const doDof = this.quality !== 'low' && c.dof > 0.01, doBloom = bl && bl.strength > 0 && this.quality !== 'low';
    if (!doDof && !doBloom) return;
    r.setRenderTarget(this.rtSmall); r.render(this.scene, this.camera);
    const w = this.rtA.width, h = this.rtA.height, pass = (m, to) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.postScene, this.postCam); };
    if (doDof) {
      const bu = this.matBlur.uniforms; let focus = c.focus; if (this._focusId) { const o = this._get(this._focusId); if (o && !c.moving) focus = this._center(o).distanceTo(this.camera.position); }
      bu.depth.value = this.rtSmall.depthTexture; bu.focus.value = Math.max(0.05, focus); bu.near.value = this.camera.near; bu.far.value = this.camera.far;
      bu.tex.value = this.rtSmall.texture; bu.dir.value.set(1 / w, 0); pass(this.matBlur, this.rtA);
      bu.tex.value = this.rtA.texture; bu.dir.value.set(0, 1 / h); pass(this.matBlur, this.rtB);
      const u = this.matComp.uniforms; u.blur.value = this.rtB.texture; u.depth.value = this.rtSmall.depthTexture;
      u.focus.value = Math.max(0.05, focus); u.near.value = this.camera.near; u.far.value = this.camera.far; u.strength.value = c.dof; u.range.value = 0.6;
      r.autoClear = false; pass(this.matComp, null); r.autoClear = true;
    }
    if (doBloom) {
      this.matBright.uniforms.tex.value = this.rtSmall.texture; this.matBright.uniforms.th.value = bl.threshold || 1.0; pass(this.matBright, this.rtA);
      const gu = this.matGauss.uniforms; gu.tex.value = this.rtA.texture; gu.dir.value.set(1 / w, 0); pass(this.matGauss, this.rtB);
      gu.tex.value = this.rtB.texture; gu.dir.value.set(0, 1 / h); pass(this.matGauss, this.rtA);
      this.matAdd.uniforms.tex.value = this.rtA.texture; this.matAdd.uniforms.k.value = bl.strength; r.autoClear = false; pass(this.matAdd, null); r.autoClear = true;
    }
  }

  /* ---------------- 文字層：引線標註、式子、大數字、標題、字幕 ---------------- */
  _drawOverlay() {
    const g = this.ctx, k = this.ov.width / this.W, W = this.W, H = this.H, t = this.time;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.ov.width, this.ov.height); g.setTransform(k, 0, 0, k, 0, 0);
    const fade = (t0, end) => Math.min(clamp((t - t0) / 0.45, 0, 1), end === Infinity ? 1 : clamp((end - t) / 0.45 + 0, 0, 1));
    const light = this.inkMode === 'dark' || (this.inkMode !== 'light' && new T.Color(this.scene.background && this.scene.background.isColor ? this.scene.background : '#222').getHSL({}).l > 0.6);
    const white = light ? 'rgba(28,29,32,' : 'rgba(245,245,242,', acc = this.accent; this._ink = white; this._halo = light ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.78)';
    g.textBaseline = 'middle'; g.shadowColor = light ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.55)'; g.shadowBlur = H * 0.012; g.shadowOffsetY = H * 0.002;
    const safe = this.safeRect(), used = this.overlay.labels.length ? this._boardTextRects(W, H) : [], trq = this.textRect();
    const topLimit = this.overlay.eq && this.layout === 'center' ? H * ((trq.y0 + trq.y1) / 2 + 0.06) : H * safe.y0 + H * 0.03;
    // 引線標註：先出點 → 拉線 → 寫字
    this.overlay.labels = this.overlay.labels.filter(L => t < L.end + 0.5);
    for (const L of this.overlay.labels) {
      const o = this.objs.get(L.id) || this._get(L.id); if (!o || o.opacity < 0.05) continue;
      const bb = this._box(o); const tip = o.arrow && o.arrow.visible ? new T.Vector3(0, o.arrow.userData.shaft.scale.y + o.arrow.userData.head.scale.y * 0.5, 0).applyMatrix4(o.arrow.matrixWorld) : null;
      const pp = L.part ? this._refPoint(L.part) : null; const p = (pp || (L.pt ? V(L.pt).add(this._origin(o)) : null) || tip || this._surfaceAnchor(o, bb)).project(this.camera);
      if (p.z > 1) continue; const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
      if (y > H * (safe.y1 + 0.05) || y < H * 0.03 || x < W * 0.02 || x > W * 0.98) continue;   // 指的東西已經不在畫面（或在字幕底下）：標籤先不畫，免得一堆線從畫面外拉進來
      const a = fade(L.t0, L.end), e = t - L.t0, fs = H * 0.0425;
      g.font = `500 ${fs}px ${FONT}`; const tw = g.measureText(L.text).width;
      /* 不出框、不重疊、不壓字幕與上方按鈕：依序試「右上、左上、右下、左下」與往外推，找第一個不和已放的標籤相撞的位置 */
      const len = H * 0.07, pref = L.side === 'left' ? -1 : L.side === 'right' ? 1 : (x > W * (safe.x0 + safe.x1) / 2 ? 1 : -1);
      const yMin = Math.max(topLimit, H * safe.y0 + fs * 0.6), yMax = H * safe.y1 - fs * 0.6;
      const rectOf = (sd, ex, ey) => { const x0 = sd > 0 ? ex : ex - tw - fs * 0.85, x1 = sd > 0 ? ex + tw + fs * 0.85 : ex; return { x0, x1, y0: ey - fs * 0.62, y1: ey + fs * 0.62 }; };
      const hit = (r) => used.some(u => r.x0 < u.x1 + fs * 0.3 && r.x1 > u.x0 - fs * 0.3 && r.y0 < u.y1 + fs * 0.15 && r.y1 > u.y0 - fs * 0.15);
      const inside = (r) => r.x0 >= W * 0.03 && r.x1 <= W * 0.97 && r.y0 >= yMin - fs * 0.62 && r.y1 <= yMax + fs * 0.62;
      let side = pref, ex = x + side * len * 0.7, ey = clamp(y - len * 0.7, yMin, yMax), best = null;
      search: for (const sd of [pref, -pref]) for (const vy of [-1, 1]) for (let k = 0; k < 6; k++) {
        const cx = x + sd * len * 0.7, cy = clamp(y + vy * (len * 0.7 + k * fs * 1.35), yMin, yMax), r = rectOf(sd, cx, cy);
        if (inside(r) && !hit(r)) { best = { sd, cx, cy, r }; break search; } }
      if (best) { side = best.sd; ex = best.cx; ey = best.cy; used.push(best.r); } else used.push(rectOf(side, ex, ey));
      const col = L.accent ? acc : null;
      const dotA = clamp(e / 0.15, 0, 1), lineP = clamp((e - 0.12) / 0.35, 0, 1), txtA = clamp((e - 0.4) / 0.4, 0, 1);
      g.globalAlpha = a * dotA; g.fillStyle = col || white + '1)'; g.beginPath(); g.arc(x, y, H * 0.0042, 0, 7); g.fill();
      g.globalAlpha = a; g.strokeStyle = col || white + '0.95)'; g.lineWidth = Math.max(1, H * 0.0018); g.beginPath(); g.moveTo(x, y);
      const mx = x + (ex - x) * Math.min(1, lineP * 1.6), my = y + (ey - y) * Math.min(1, lineP * 1.6); g.lineTo(mx, my);
      if (lineP > 0.62) g.lineTo(ex + side * fs * 0.6 * (lineP - 0.62) / 0.38, ey); g.stroke();
      g.globalAlpha = a * txtA; g.fillStyle = col || white + '1)'; g.textAlign = side > 0 ? 'left' : 'right'; this._ft(g, L.text, ex + side * fs * 0.85, ey);
    }
    g.globalAlpha = 1;
    const tr = this.textRect();
    // 標題（片頭用）9%
    const ti = this.overlay.title; if (ti) { const a = fade(ti.t0, ti.end); if (a <= 0 && t > ti.end) this.overlay.title = null; else { g.globalAlpha = a; g.font = `700 ${H * 0.09}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = white + '1)'; this._fitText(g, ti.text, W / 2, H * 0.42, W * 0.84, H * 0.09, 700, FONT); } }
    // 式子 7%（一個畫面最多一條）
    const eq = this.overlay.eq; let eqY = null;
    let numX = null; const nm0 = this.overlay.num, beside = this._numBeside();
    if (eq) { const a = fade(eq.t0, eq.end); if (t > eq.end + 0.5) this.overlay.eq = null; else { g.globalAlpha = a; g.textAlign = 'center'; const cx = W * (tr.x0 + tr.x1) / 2; eqY = this.layout === 'left' || this.layout === 'right' || this.layout === 'text' ? H * ((tr.y0 + tr.y1) / 2 - 0.06) : H * (tr.y0 + tr.y1) / 2; const L = this._eqLines(eq.text);
      if (beside && nm0) { const v = nm0.raw != null ? nm0.raw : nm0.value.toFixed(nm0.dec); g.font = `700 ${H * 0.09}px ${FONT}`; let wn = g.measureText(v).width; g.font = `400 ${H * 0.045}px ${FONT}`; if (nm0.unit) wn += g.measureText(' ' + nm0.unit).width;
        const gap = H * 0.05, Wav = W * (tr.x1 - tr.x0) * 0.95, col = (this._ink || 'rgba(245,245,242,') + '1)'; g.save(); g.globalAlpha = 0; const we = drawMath(g, L[0], 0, eqY, Math.max(W * 0.2, Wav - wn - gap), H * 0.07, col, 'left', this.accent); g.restore();
        const x0 = cx - (we + gap + wn) / 2; drawMath(g, L[0], x0, eqY, Math.max(W * 0.2, Wav - wn - gap), H * 0.07, col, 'left', this.accent); numX = x0 + we + gap + wn / 2; }
      else L.forEach((x, i) => this._drawEq(g, x, cx, eqY + (i - (L.length - 1) / 2) * H * 0.075, W * (tr.x1 - tr.x0), H * (L.length > 1 ? 0.06 : 0.07))); } }
    // 大數字配小單位，從 0 跳到結果
    const nm = this.overlay.num;
    if (nm) { const a = fade(nm.t0, nm.end); if (t > nm.end + 0.5) this.overlay.num = null; else {
      const p = EASE.out(clamp((t - nm.t0) / nm.dur, 0, 1)), v = nm.raw != null ? nm.raw : (nm.value * p).toFixed(nm.dec);   // 不是數字的（「-」「×10」）照原字顯示，不印 NaN g.globalAlpha = a;
      const cx = numX != null ? numX : W * (tr.x0 + tr.x1) / 2, cy = numX != null ? eqY : eqY != null ? eqY + H * 0.12 : (this.layout === 'center' ? H * (tr.y0 + tr.y1) / 2 : H * (tr.y0 + tr.y1) / 2);
      g.font = `700 ${H * 0.09}px ${FONT}`; const w1 = g.measureText(v).width; g.font = `400 ${H * 0.045}px ${FONT}`; const w2 = nm.unit ? g.measureText(' ' + nm.unit).width : 0;
      const x0 = cx - (w1 + w2) / 2; g.textAlign = 'left'; g.fillStyle = acc; g.font = `700 ${H * 0.09}px ${FONT}`; this._ft(g, v, x0, cy);
      if (nm.unit) { g.fillStyle = white + '0.92)'; g.font = `400 ${H * 0.045}px ${FONT}`; this._ft(g, ' ' + nm.unit, x0 + w1, cy + H * 0.018); } } }
    // 左上角小標題（章節名）＋強調色細線
    const tg = this.overlay.tag; if (tg) { const a = clamp((t - tg.t0) / 0.5, 0, 1), fs = H * 0.034, x = W * 0.035, y = H * (0.06 + this._ut()); g.globalAlpha = a; g.shadowBlur = 0; g.fillStyle = acc; g.fillRect(x, y - fs * 0.55, Math.max(2, H * 0.003), fs * 1.1); g.fillStyle = white + '0.95)'; g.font = `600 ${fs}px ${FONT}`; g.textAlign = 'left'; this._ft(g, tg.text, x + fs * 0.45, y); g.shadowBlur = H * 0.012; }
    // 字幕（下方 18%），關鍵字念到時變強調色
    const sb = this.overlay.sub;
    if (sb && sb.text) {
      const a = clamp((t - sb.t0) / 0.3, 0, 1) * (this.time > this.beatEnd + 0.4 && !this.beats[this.bi + 1] && this.final ? clamp(1 - (this.time - this.beatEnd - 0.4) / 0.5, 0, 1) : 1);
      g.globalAlpha = a; const fs = H * 0.04; g.font = `400 ${fs}px ${FONT}`; g.textAlign = 'left';
      const segs = []; const re = /【([^】]*)】|([^【]+)/g; let m; const stx = Cine.spaced(sb.text); while ((m = re.exec(stx))) segs.push(m[1] != null ? { s: m[1], key: true } : { s: m[2], key: false });
      const lines = [[]]; let lw = 0; const maxW = W * 0.84;
      for (const sg of segs) for (const ch of (sg.key ? [sg.s] : [...sg.s])) { const w = g.measureText(ch).width; if (lw + w > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push({ ch, w, key: sg.key }); lw += w; }
      const lh = fs * 1.35, y0 = H * (1 - 0.09 - this._ub()) - (lines.length - 1) * lh / 2;
      lines.slice(0, 3).forEach((ln, i) => { const tw = ln.reduce((s, c) => s + c.w, 0); let x = (W - tw) / 2;
        for (const c of ln) { const kt = c.key ? (sb.keys.find(k => k.word === c.ch) || {}).t : null; g.fillStyle = c.key && kt != null && t - sb.t0 >= kt ? acc : white + '0.97)'; this._ft(g, c.ch, x, y0 + i * lh); x += c.w; } });
    }
    g.globalAlpha = 1; g.shadowBlur = 0;
  }
  _fitText(g, s, x, y, maxW, size, weight, font) { let fs = size; g.font = `${weight} ${fs}px ${font}`; while (g.measureText(s).width > maxW && fs > 8) { fs *= 0.92; g.font = `${weight} ${fs}px ${font}`; } this._ft(g, s, x, y); }
  // 字加描邊：任何底色上都看得清楚（淺色＝白邊、深色＝黑邊）
  _ft(g, s, x, y) { const m = /([\d.]+)px/.exec(g.font), fs = m ? +m[1] : 16, sb = g.shadowBlur, ss = g.strokeStyle, lw = g.lineWidth;
    g.shadowBlur = 0; g.lineJoin = 'round'; g.strokeStyle = this._halo || 'rgba(0,0,0,0.78)'; g.lineWidth = Math.max(1.5, fs * 0.16); g.strokeText(s, x, y);
    g.shadowBlur = sb; g.strokeStyle = ss; g.lineWidth = lw; g.fillText(s, x, y); }
  /* 式子：變數斜體襯線、數字與符號正體；超寬自動縮小（數學在 3D 裡怎麼呈現之後再談，這裡先用平面版） */
  /* 兩條以上的式子（用，；分開）太長時分行，一行一條，不要擠成一行縮到看不清 */
  _eqLines(t) { t = String(t); return t.length > 28 || t.includes('\n') ? t.split(/\s*[，；;]\s*|\n/).filter(Boolean).slice(0, 3) : [t]; }
  /* 式子只有一行時，大數字放在式子同一行的右邊（不再往下疊一行，主體才不會被擠到上面跟大數字疊在一起） */
  _numBeside() { const eq = this.overlay && this.overlay.eq; return !!(eq && this.overlay.num && this._eqLines(eq.text).length === 1); }
  _drawEq(g, s, cx, cy, maxW, size) { drawMath(g, s, cx, cy, maxW * 0.95, size, (this._ink || 'rgba(245,245,242,') + '1)', 'center', this.accent); }

  /* ---------------- 給模型讀的畫面現況（只傳變化時用） ---------------- */
  snapshotText() {
    const f = (v) => v.toArray().map(x => +x.toFixed(2)).join(',');
    const lines = ['set ' + this.set.name + ' accent ' + this.accent];
    for (const o of this.objs.values()) { if (o.zone && o.zone.name !== this.zone) continue; const s = o.spec; lines.push(`${o.id} ${o.kind}${s.mat ? ' ' + s.mat : ''} at[${f(o.root.position)}]${o.opacity < 0.5 ? ' hidden' : ''}${o.support && o.support.id ? ' on ' + o.support.id : ''}`); }
    lines.push('cam pos[' + f(this.cam.pos) + '] look[' + f(this.cam.look) + '] fov ' + Math.round(this.cam.fov));
    return lines.join('\n');
  }
  fullscreen() { const el = this.host; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }
  clear() {
    for (const o of this.objs.values()) { this.world.remove(o.root); this._dispose(o); }
    this.objs.clear(); for (const Z of this.zones.values()) this.world.remove(Z.root); this.zones.clear(); this._nextSlot = 0; this.zone = null; this.camZone = null; this._loadZone = null; this.beats = []; this.bi = -1; this._beatBase = 0; this.tweens = []; this.sims = []; this.issues = []; this.final = false; this._ended = false;
    this.overlay = { labels: [], eq: null, num: null, title: null, sub: null }; this.layout = 'center';
  }
  /* 首頁還沒進 3D 時先停（不佔顯卡）；進場時再開 */
  pause() { this.running = false; cancelAnimationFrame(this._raf); }
  resume() { if (this.running || this.opts.manual) return; this.running = true; this._last = performance.now(); this._raf = requestAnimationFrame(this._loop); }
  destroy() { this.running = false; cancelAnimationFrame(this._raf); this.renderer.dispose(); this.host.innerHTML = ''; }
}
export { SETS };
