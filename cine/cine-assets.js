/* Cine3D — 質感與實景（材質、程序貼圖、場景佈景）
   模型不用寫質感：物件只寫 mat:'wood' 之類的名字，這裡統一套上 PBR 材質。
   貼圖全部用 canvas 一次產生並快取（不下載圖片，0 等待）。 */
import * as T from './vendor/three-cine.min.js';

const TEX = new Map();
function canvasTex(key, size, draw, { srgb = true, repeat = 1 } = {}) {
  const k = key + '|' + repeat;
  if (TEX.has(k)) return TEX.get(k);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 4;
  TEX.set(k, t); return t;
}
function rnd(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

/* 木紋：年輪條紋＋細纖維 */
function woodTex(tone = '#9a6a3f', repeat = 1) {
  return canvasTex('wood' + tone, 512, (g, n) => {
    const r = rnd(7); g.fillStyle = tone; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) {
      const y = r() * n, a = 0.04 + r() * 0.09, w = 1 + r() * 5;
      g.strokeStyle = r() < 0.5 ? `rgba(40,20,5,${a})` : `rgba(255,220,170,${a * 0.7})`; g.lineWidth = w;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= n; x += 32) g.lineTo(x, y + Math.sin(x / 90 + i) * 6 + (r() - 0.5) * 3);
      g.stroke();
    }
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(30,15,5,${r() * 0.06})`; g.fillRect(r() * n, r() * n, 1 + r() * 14, 1); }
  }, { repeat });
}
/* 細雜訊（金屬拉絲、混凝土、塑膠顆粒的粗糙度） */
function noiseTex(kind, repeat = 1) {
  return canvasTex('n' + kind, 256, (g, n) => {
    const r = rnd(kind.length * 31 + 5); const d = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let v;
      if (kind === 'brushed') v = 150 + (Math.sin(y * 1.7 + r() * 0.5) * 30) + r() * 40;
      else if (kind === 'concrete') v = 120 + r() * 70 + Math.sin(x / 9) * Math.cos(y / 11) * 12;
      else v = 175 + r() * 45;
      const i = (y * n + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    if (kind === 'concrete') for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,60,60,${r() * 0.15})`; g.beginPath(); g.arc(r() * n, r() * n, 1 + r() * 3, 0, 7); g.fill(); }
  }, { srgb: false, repeat });
}
function plasterTex(tone = '#d9d4cb') {
  return canvasTex('plaster' + tone, 256, (g, n) => {
    const r = rnd(11); g.fillStyle = tone; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.035})`; g.fillRect(r() * n, r() * n, 2, 2); }
  }, { repeat: 3 });
}
function grassTex() {
  return canvasTex('grass', 512, (g, n) => {
    const r = rnd(3); g.fillStyle = '#56703a'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 26000; i++) { const h = 70 + r() * 40, l = 22 + r() * 22; g.strokeStyle = `hsla(${h},40%,${l}%,0.5)`; const x = r() * n, y = r() * n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 5); g.stroke(); }
  }, { repeat: 14 });
}
function slateTex() {
  return canvasTex('slate', 256, (g, n) => {
    const r = rnd(19); g.fillStyle = '#2c3034'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.03})`; g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2); }
  }, { repeat: 2 });
}

/* 材質表：名字 → PBR 參數。顏色可由物件 color 覆蓋（木紋等有貼圖的會乘上顏色）。 */
export const MATS = {
  wood:     { color: '#ffffff', map: () => woodTex('#a8763f'), roughness: 0.55, metalness: 0 },
  darkwood: { color: '#ffffff', map: () => woodTex('#5a3b22'), roughness: 0.5, metalness: 0 },
  steel:    { color: '#c9ccd0', roughness: 0.32, metalness: 1, rmap: () => noiseTex('brushed') },
  aluminum: { color: '#dfe2e6', roughness: 0.38, metalness: 1, rmap: () => noiseTex('brushed') },
  copper:   { color: '#d38a5a', roughness: 0.3, metalness: 1 },
  gold:     { color: '#e5bf6a', roughness: 0.25, metalness: 1 },
  chrome:   { color: '#f2f2f2', roughness: 0.08, metalness: 1 },
  plastic:  { color: '#e9e6e1', roughness: 0.42, metalness: 0, rmap: () => noiseTex('plastic') },
  rubber:   { color: '#2b2b2b', roughness: 0.85, metalness: 0 },
  ceramic:  { color: '#f1eee8', roughness: 0.18, metalness: 0, clearcoat: 0.6 },
  /* 玻璃、水：用半透明＋亮面塗層，不用折射（transmission）。折射每一格要多畫一次整個場景（耗顯卡），
     而且小東西、深色背景下會折射到黑色，整顆變黑 */
  glass:    { color: '#ffffff', roughness: 0.04, metalness: 0, clearcoat: 1, opacity: 0.22, glassy: true },
  water:    { color: '#9fd0ff', roughness: 0.05, metalness: 0, clearcoat: 1, opacity: 0.5, glassy: true },
  paper:    { color: '#f4f1ea', roughness: 0.9, metalness: 0 },
  stone:    { color: '#9b9790', roughness: 0.8, metalness: 0, rmap: () => noiseTex('concrete') },
  concrete: { color: '#a3a19c', roughness: 0.9, metalness: 0, map: () => noiseTex('concrete', 2) },
  fabric:   { color: '#7d8590', roughness: 1, metalness: 0, sheen: 1 },
  matte:    { color: '#ececec', roughness: 0.6, metalness: 0 },
  /* 引擎自己用：受力箭頭、長條、座標軸（有厚度與陰影的「2D 圖形」） */
  ink:      { color: '#f3f3f1', roughness: 0.45, metalness: 0 },
  emissive: { color: '#ffffff', roughness: 1, metalness: 0, emissive: 1 },
};
export function makeMaterial(name, color) {
  const p = MATS[name] || MATS.matte;
  const phys = p.transmission || p.clearcoat || p.sheen;
  const m = new (phys ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)({ roughness: p.roughness, metalness: p.metalness });
  m.color.set(color || p.color);
  if (p.map) m.map = p.map();
  if (p.rmap) m.roughnessMap = p.rmap();
  if (p.transmission) { m.transmission = p.transmission; m.thickness = p.thickness; m.ior = p.ior; }
  if (p.opacity != null) { m.transparent = true; m.opacity = p.opacity; m.depthWrite = false; }
  if (p.glassy) { m.side = T.DoubleSide; m.envMapIntensity = 1.6; m.specularIntensity = 1; }
  if (p.clearcoat) { m.clearcoat = p.clearcoat; m.clearcoatRoughness = 0.1; }
  if (p.sheen) { m.sheen = p.sheen; m.sheenColor = new T.Color(color || p.color); }
  if (p.emissive) { m.emissive = new T.Color(color || p.color); m.emissiveIntensity = 1.2; m.fog = false; }   // 會發光的東西（太陽、燈）不被霧吃掉，遠遠也是亮的
  m.userData.matName = name;
  return m;
}

/* 小工具：圓角、倒邊的高品質積木 */
export function roundedBox(w, h, d, r) {
  r = Math.min(r == null ? Math.min(w, h, d) * 0.08 : r, Math.min(w, h, d) * 0.45);
  return new T.RoundedBoxGeometry(w, h, d, 4, r);
}
/* 倒邊圓柱：用旋轉曲線做，邊緣有小圓角，打光才有高光線 */
export function bevelCylinder(r, h, bevel, rTop) {
  rTop = rTop == null ? r : rTop; bevel = Math.min(bevel == null ? Math.min(r, h) * 0.08 : bevel, h / 2.2, Math.min(r, rTop) * 0.9);
  const pts = [new T.Vector2(0, 0)];
  const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 5; i++) { const a = a0 + (a1 - a0) * i / 5; pts.push(new T.Vector2(cx + Math.cos(a) * bevel, cy + Math.sin(a) * bevel)); } };
  arc(r - bevel, bevel, -Math.PI / 2, 0); arc(rTop - bevel, h - bevel, 0, Math.PI / 2); pts.push(new T.Vector2(0, h));
  const g = new T.LatheGeometry(pts, 48); g.translate(0, -h / 2, 0); return g;
}
export function wedge(len, deg, w) {
  const hgt = len * Math.tan(deg * Math.PI / 180);
  const s = new T.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, hgt); s.lineTo(-len / 2, 0);
  const b = Math.min(0.012, hgt * 0.1, w * 0.1);
  const g = new T.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3 });
  g.translate(0, 0, -(w - 2 * b) / 2); g.computeVertexNormals(); return { geo: g, h: hgt };
}

/* ---------------- 實景佈景 ----------------
   主體放在符合主題的實景中，佈景只當背景：遠處道具靠景深虛化，背景有慢速等速微動（灰塵、雲、星空），亮度固定。
   回傳 { group, ground(y 高度), extent(可用桌面半徑), update(dt), sun(主光方向), bg(背景色), scale } */
export function buildSet(name, scene, opt = {}) {
  const g = new T.Group(); g.name = 'set:' + name;
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  let update = () => {}, ground = 0, extent = 1.1, bg = '#20232a', sun = [2.5, 4, 2], sunColor = '#fff1de', sunI = 3.2, envI = 0.55, scale = 1, fog = null;
  const S = name || 'desk';
  let slotFn = () => {}, gap = 4;
  if (S === 'desk' || S === 'lab' || S === 'workshop') {
    /* 長桌＋長牆：場景地圖的每個場景放在桌上不同位置（每格 4 公尺），道具群在用到時才建（省記憶體） */
    const top = S === 'lab' ? new T.MeshStandardMaterial({ map: slateTex(), roughness: 0.35 }) : S === 'workshop' ? makeMaterial('concrete') : makeMaterial('wood');
    const x0 = -3, x1 = 45, tw = x1 - x0, td = 1.8, th = 0.05, cx = (x0 + x1) / 2;
    if (top.map) { top.map = top.map.clone(); top.map.repeat.set(tw / 3.2, 1); top.map.needsUpdate = true; }
    const table = add(new T.BoxGeometry(tw, th, td), top, cx, -th / 2, -0.2); table.userData.setPart = 'top';
    const wallMat = new T.MeshStandardMaterial({ map: plasterTex(S === 'lab' ? '#cfd6d8' : S === 'workshop' ? '#9da3a6' : '#d8d1c6'), roughness: 0.95 });
    wallMat.map = wallMat.map.clone(); wallMat.map.repeat.set(tw / 4, 2); wallMat.map.needsUpdate = true;
    const wall = add(new T.PlaneGeometry(tw + 20, 6), wallMat, cx, 2.2, -1.6); wall.castShadow = false; wall.userData.setPart = 'wall';
    const floor = add(new T.PlaneGeometry(tw + 30, 14), new T.MeshStandardMaterial({ color: '#3a3430', roughness: 0.9 }), cx, -0.78, 0); floor.rotation.x = -Math.PI / 2;
    const legMat = makeMaterial(S === 'workshop' ? 'steel' : 'darkwood'), legGeo = roundedBox(0.06, 0.73, 0.06, 0.01);
    const made = new Set();
    slotFn = (i) => {
      if (made.has(i)) return; made.add(i); const ox = i * gap, r = rnd(17 + i * 7), side = i % 2 ? -1 : 1;
      add(legGeo, legMat, ox - 1.9, -0.415, 0.5);
      if (S === 'desk') {
        const bookCols = ['#6b4a3a', '#3e5568', '#8a7a5c', '#5b6b4f'];
        bookCols.forEach((c, k) => add(roundedBox(0.34 - k * 0.03, 0.045, 0.24, 0.006), makeMaterial('paper', c), ox - side * 1.15 + k * 0.01, 0.0225 + k * 0.046, -0.85, k * 0.12 + r()));
        add(bevelCylinder(0.045, 0.1, 0.006), makeMaterial('ceramic', '#e8e2d8'), ox + side * 1.05, 0.05, -0.8);
        if (r() < 0.6) { add(bevelCylinder(0.09, 0.14, 0.01, 0.11), makeMaterial('ceramic', '#b8705a'), ox - side * 1.45, 0.07, -0.55);
          const lm = new T.MeshStandardMaterial({ color: '#3f6a3a', roughness: 0.6 }), lg = new T.SphereGeometry(0.06, 14, 10);
          for (let k = 0; k < 7; k++) { const lf = add(lg, lm, ox - side * 1.45 + Math.cos(k) * 0.06, 0.2 + k * 0.025, -0.55 + Math.sin(k * 2) * 0.05); lf.scale.set(0.5, 1.4, 0.3); lf.rotation.z = (k - 3) * 0.3; } }
        else { const lm = makeMaterial('steel', '#2a2a2a'); add(bevelCylinder(0.08, 0.02, 0.005), lm, ox + side * 1.35, 0.01, -1.0); const arm = add(new T.CylinderGeometry(0.008, 0.008, 0.5), lm, ox + side * 1.35, 0.26, -1.0); arm.rotation.z = 0.25 * side; const sh = add(new T.ConeGeometry(0.09, 0.12, 32, 1, true), lm, ox + side * 1.27, 0.52, -1.0); sh.rotation.z = 0.9 * side; }
      } else if (S === 'lab') {
        const glass = makeMaterial('glass');
        const flask = (x, z, sc) => { const pp = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pp.push(new T.Vector2(t < 0.6 ? 0.07 * sc * Math.sin(Math.PI * (0.15 + t * 0.85)) + 0.01 * sc : 0.022 * sc, t * 0.22 * sc)); } add(new T.LatheGeometry(pp, 32), glass, x, 0, z); };
        flask(ox - side * 1.1, -0.8, 1.2); flask(ox - side * 0.9, -0.95, 0.9); flask(ox + side * 1.15, -0.85, 1.1);
        add(roundedBox(2.6, 0.03, 0.3, 0.005), makeMaterial('steel'), ox, 0.9, -1.45);
        for (let k = 0; k < 6; k++) add(bevelCylinder(0.04, 0.14 + (k % 3) * 0.04, 0.004), makeMaterial(k % 2 ? 'glass' : 'plastic', k % 2 ? null : '#d8d4cc'), ox - 1 + k * 0.4, 0.99, -1.45);
      } else {
        add(roundedBox(2.4, 1.0, 0.02, 0.004), makeMaterial('plastic', '#b9a98a'), ox, 0.8, -1.55);
        for (let k = 0; k < 5; k++) { const t = add(roundedBox(0.03, 0.28, 0.02, 0.006), makeMaterial(k % 2 ? 'steel' : 'rubber', k % 2 ? null : '#b3402f'), ox - 0.8 + k * 0.38, 0.8, -1.52); t.rotation.z = (k - 2) * 0.1; }
      }
    };
    // 灰塵：慢速等速飄動（背景微動，不搶主體），跟著鏡頭所在的場景
    const N = 140, pos = new Float32Array(N * 3), r = rnd(5);
    for (let i = 0; i < N; i++) { pos[i * 3] = (r() - 0.5) * 3; pos[i * 3 + 1] = r() * 1.4; pos[i * 3 + 2] = -1.4 + r() * 1.6; }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const dust = new T.Points(pg, new T.PointsMaterial({ color: '#fff4e0', size: 0.004, transparent: true, opacity: 0.22, depthWrite: false }));
    g.add(dust);
    update = (dt, focusX) => { if (focusX != null) dust.position.x = focusX; for (let i = 0; i < N; i++) { pos[i * 3 + 1] += dt * 0.012; pos[i * 3] += dt * 0.004; if (pos[i * 3 + 1] > 1.4) pos[i * 3 + 1] = 0; } pg.attributes.position.needsUpdate = true; };
    bg = S === 'workshop' ? '#2a2c2e' : '#2b2622'; envI = 0.8;
    if (S === 'lab') { sunColor = '#eef4ff'; bg = '#22272b'; }
    extent = 1.2;
  } else if (S === 'outdoor' || S === 'road') {
    scale = 6;
    const gm = S === 'road' ? new T.MeshStandardMaterial({ map: noiseTex('concrete', 30), color: '#5d5f63', roughness: 0.95 }) : new T.MeshStandardMaterial({ map: grassTex(), roughness: 1 });
    const gr = add(new T.CircleGeometry(80, 64), gm, 0, 0, 0); gr.rotation.x = -Math.PI / 2; gr.castShadow = false; gr.userData.setPart = 'top';
    if (S === 'road') for (let i = -10; i <= 10; i++) { const l = add(new T.PlaneGeometry(0.15, 1.6), new T.MeshStandardMaterial({ color: '#e8e4d8', roughness: 0.8 }), i * 3.2, 0.003, 0); l.rotation.x = -Math.PI / 2; l.rotation.z = Math.PI / 2; l.castShadow = false; }
    // 天空漸層（固定亮度）＋遠山＋樹
    const sky = new T.Mesh(new T.SphereGeometry(120, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: {},
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(vec3(0.83,0.86,0.88), vec3(0.36,0.55,0.78), pow(h,0.6)); gl_FragColor = vec4(c,1.); }' }));
    g.add(sky); sky.userData.setPart = 'sky';
    const r = rnd(9), treeMat = new T.MeshStandardMaterial({ color: '#3d5a34', roughness: 0.8 }), trunk = makeMaterial('darkwood');
    for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = 18 + r() * 25, x = Math.cos(a) * d, z = -Math.abs(Math.sin(a) * d) - 6; const s = 0.8 + r() * 1.2; add(new T.CylinderGeometry(0.12 * s, 0.16 * s, 1.2 * s), trunk, x, 0.6 * s, z); const c = add(new T.SphereGeometry(1.1 * s, 20, 14), treeMat, x, 1.9 * s, z); c.scale.y = 1.25; }
    const clouds = new T.Group(); g.add(clouds);
    for (let i = 0; i < 7; i++) { const c = new T.Mesh(new T.SphereGeometry(3, 16, 10), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.85 })); c.scale.set(2.5, 0.6, 1); c.position.set(-60 + i * 18, 26 + r() * 8, -70 - r() * 15); clouds.add(c); }
    update = (dt) => { clouds.position.x += dt * 0.25; if (clouds.position.x > 30) clouds.position.x = -30; };
    bg = '#a9c3dc'; sun = [8, 14, 6]; sunI = 3.6; envI = 0.7; extent = 8; fog = new T.Fog('#c7d6e2', 40, 110); gap = 16;
  } else if (S === 'grid') {
    /* 格線空間：近黑（或純白）背景、延伸到遠方的發光格線、可選鏡面地板與背後的發光框。
       opt = { bg, floor:'#色', mirror:0~1, grid:'#色', gridGlow:倍數, cell:格寬, frame:'#色'|null, fogNear, fogFar } */
    const o = Object.assign({ bg: '#030507', floor: '#05070a', mirror: 0.5, grid: '#47c7ff', gridGlow: 2.2, cell: 0.25, frame: null, fogNear: 4, fogFar: 22 }, opt);
    bg = o.bg; envI = o.envI != null ? o.envI : 0.25; sunI = o.sunI != null ? o.sunI : 1.6; sunColor = o.sunColor || '#e8f2ff'; sun = [1.5, 4, 2.5];
    fog = new T.Fog(o.bg, o.fogNear, o.fogFar);
    const R = 60;   // 地板夠大：開場從高空往下看也看不到邊
    if (o.mirror > 0) {
      const ref = new T.Reflector(new T.PlaneGeometry(R, R), { textureWidth: 512, textureHeight: 512, color: new T.Color(o.floor).lerp(new T.Color('#ffffff'), 0).multiplyScalar(1) });
      ref.rotation.x = -Math.PI / 2; ref.position.y = -0.002; g.add(ref); ref.userData.setPart = 'mirror';
      const film = new T.Mesh(new T.PlaneGeometry(R, R), new T.MeshStandardMaterial({ color: o.floor, roughness: 0.35, metalness: 0, transparent: true, opacity: 1 - o.mirror * 0.55 }));
      film.rotation.x = -Math.PI / 2; film.receiveShadow = true; g.add(film); film.userData.setPart = 'top';
    } else { const fl = add(new T.PlaneGeometry(R, R), new T.MeshStandardMaterial({ color: o.floor, roughness: 0.85 }), 0, 0, 0); fl.rotation.x = -Math.PI / 2; fl.castShadow = false; fl.userData.setPart = 'top'; }
    // 鏡頭越高，格線淡出的距離越遠（高空俯瞰時格線鋪滿大地）
    // 格線：一張平面上用著色器算線（抗鋸齒、遠處淡出），比幾百條線段省；顏色乘倍數變 HDR，配合輝光就會發光
    // major＝每幾格一條粗主線（紋路更清楚），cross＝主線交點的小十字（科技感），細線用 op×minor。十字是裝飾：鏡頭貼很近（拍幾公分的小零件）時十字在畫面上會變成一大塊，寬度超過幾個像素就淡掉
    const gridMat = (axis) => new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false,
      uniforms: { col: { value: new T.Color(o.grid).multiplyScalar(o.gridGlow) }, op: { value: o.gridOpacity != null ? o.gridOpacity : 0.8 }, cell: { value: o.cell }, fadeFar: { value: o.fogFar * 0.8 }, w: { value: o.lineW || 1.2 },
        major: { value: o.major || 0 }, minor: { value: o.minor != null ? o.minor : 1 }, cross: { value: o.cross ? 1 : 0 }, k: { value: 1 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform vec3 col; uniform float op, cell, fadeFar, w, major, minor, cross, k; varying vec3 vW;
        float ln(vec2 g, float wd){ vec2 d = abs(fract(g - 0.5) - 0.5) / fwidth(g); return 1.0 - min(min(d.x, d.y) / wd, 1.0); }
        void main(){ vec2 p = ${axis ? 'vW.xy' : 'vW.xz'}; vec2 g = p / cell; float l = ln(g, w) * minor;
          if (major > 0.5) { vec2 G = g / major; l = max(l, ln(G, w * 1.9));
            if (cross > 0.5) { vec2 q = abs(fract(G + 0.5) - 0.5) * major; float c = step(min(q.x, q.y), 0.035) * step(max(q.x, q.y), 0.12) * (1.0 - smoothstep(4.0, 10.0, 0.035 / max(fwidth(g).x, 1e-5))); l = max(l, c * 1.2); } }
          float dist = length(vW - cameraPosition); float hc = max(cameraPosition.y - 1.5, 0.0); float f = 1.0 - smoothstep(fadeFar * 0.35 + hc * 0.9, fadeFar + hc * 2.2, dist);
          float a = l * op * f * k; if (a < 0.003) discard; gl_FragColor = vec4(col, min(a, 1.0));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const gm = gridMat(0), mats = [gm];
    const grid = new T.Mesh(new T.PlaneGeometry(R, R), gm); grid.rotation.x = -Math.PI / 2; grid.position.y = 0.002; grid.renderOrder = 2; g.add(grid);
    // 背後的格線牆：地板＋牆的轉角讓空間一眼看得出來（淺色純白時特別需要）
    if (o.wall) { const wd = typeof o.wall === 'number' ? o.wall : 4.5, wm = gridMat(1); mats.push(wm);
      const wl = new T.Mesh(new T.PlaneGeometry(R, 12), wm); wl.position.set(0, 6, -wd); wl.renderOrder = 2; g.add(wl);
      if (o.wallColor) { const wb = new T.Mesh(new T.PlaneGeometry(R, 12), new T.MeshStandardMaterial({ color: o.wallColor, roughness: 0.9 })); wb.position.set(0, 6, -wd - 0.01); wb.receiveShadow = true; g.add(wb); } }
    // 天空漸層：地平線附近與頂端不同色，霧色＝地平線色，地板自然消失在遠方，看得出深度
    let sky = null; if (o.sky) { const top = new T.Color(o.sky[0]), hor = new T.Color(o.sky[1] || o.bg);
      sky = new T.Mesh(new T.SphereGeometry(150, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
        uniforms: { top: { value: top }, hor: { value: hor }, k: { value: 1 } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform vec3 top, hor; uniform float k; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); gl_FragColor = vec4(mix(hor, top, pow(h, 0.45)) * k, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); sky.renderOrder = -10; sky.userData.setPart = 'sky'; g.add(sky); fog.color.copy(hor); }
    g.userData.gridMats = mats; g.userData.sky = sky;
    if (o.frame) { // 背後的發光框（像一面螢幕牆）
      const fw = 4.2, fh = 1.9, r = 0.18, sh = new T.Shape(); sh.moveTo(-fw / 2 + r, 0); sh.lineTo(fw / 2 - r, 0); sh.quadraticCurveTo(fw / 2, 0, fw / 2, r); sh.lineTo(fw / 2, fh); sh.moveTo(-fw / 2, fh); sh.lineTo(-fw / 2, r); sh.quadraticCurveTo(-fw / 2, 0, -fw / 2 + r, 0);
      const fp = sh.getPoints(40).map(p => new T.Vector3(p.x, p.y, 0)); const curve = new T.CatmullRomCurve3(fp);
      const tube = new T.Mesh(new T.TubeGeometry(curve, 160, 0.012, 8, false), new T.MeshBasicMaterial({ color: new T.Color(o.frame).multiplyScalar(2.5) }));
      tube.position.set(0, 0.25, -2.2); g.add(tube);
      const wall = new T.Mesh(new T.PlaneGeometry(fw - 0.02, fh), new T.MeshBasicMaterial({ color: o.bg })); wall.position.set(0, 0.25 + fh / 2, -2.21); g.add(wall);
      const wg = []; for (let i = 0; i <= 28; i++) { const x = -fw / 2 + i * fw / 28; wg.push(x, 0.25, -2.205, x * 0.15, 0.25 + fh, -2.205); } for (let j = 0; j <= 10; j++) { const y = 0.25 + fh * Math.pow(j / 10, 1.7); const k = 1 - 0.85 * Math.pow(j / 10, 1.7); wg.push(-fw / 2 * k - fw / 2 * (1 - k) * 0.15 * 0, y, -2.205, fw / 2 * k, y, -2.205); }
      const wgg = new T.BufferGeometry(); wgg.setAttribute('position', new T.Float32BufferAttribute(wg, 3)); g.add(new T.LineSegments(wgg, new T.LineBasicMaterial({ color: new T.Color(o.grid).multiplyScalar(1.4), transparent: true, opacity: 0.6 })));
    }
    update = () => {};
    extent = 1.6; gap = 5;
  } else if (S === 'space') {
    scale = 4; ground = null;
    const N = 900, pos = new Float32Array(N * 3), r = rnd(13);
    for (let i = 0; i < N; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); pos[i * 3] = 90 * s * Math.cos(a); pos[i * 3 + 1] = 90 * u; pos[i * 3 + 2] = 90 * s * Math.sin(a); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const stars = new T.Points(pg, new T.PointsMaterial({ color: '#ffffff', size: 1.2, sizeAttenuation: false, transparent: true, opacity: 0.8 }));
    g.add(stars); update = (dt) => { stars.rotation.y += dt * 0.004; };
    bg = '#05060a'; sun = [10, 3, 6]; sunI = 4; envI = 0.15; extent = 6; gap = 12;
  }
  scene.add(g);
  return { group: g, ground, extent, update, bg, sun, sunColor, sunI, envI, scale, fog, name: S, gap, slot: slotFn };
}
export const SETS = ['desk', 'lab', 'workshop', 'outdoor', 'road', 'space', 'grid'];
