/* MIX A 實驗台（Richard 12/21 07:29：「圖表太多了，要增加實體的東西，例如實驗」）
   根因：引擎幾乎都是圖表與示意圖，講到實驗時只能畫線條圖示或寫字，看不到「真的器材」。
   做法：一張實驗台＝桌面＋真實器材（玻璃有透光漸層與反光、液體有顏色與液面、每件器材落在桌上有接觸陰影），
   再加上會動的物理現象：酒精燈火焰跳動、加熱冒泡、冒蒸氣、滴定管／滴管滴液、倒液體的水流、變色、沉澱、彈簧振動、燈泡發光、碼錶走動。
   模型只寫器材清單與關係（in 放進、on 放上、over 在上方滴、pour 倒進、heat 加熱），位置、大小、陰影、動畫全由引擎算。 */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return;
  const R = SB.R, { el, txt, INK, SUB, ACC, col, soft, W, wrap, AW, num, arr, live } = G;
  const LIQ = { water: '#7fb7e6', 水: '#7fb7e6', 清水: '#7fb7e6', pink: '#ec6fa8', 粉紅: '#ec6fa8', 酚酞: '#ec6fa8', 紅: '#e0533d', red: '#e0533d', blue: '#3f7fd8', 藍: '#3f7fd8', 硫酸銅: '#2f8fd8', 綠: '#38a35a', green: '#38a35a', yellow: '#e7c234', 黃: '#e7c234', 橙: '#ef8a2f', orange: '#ef8a2f', purple: '#8a5cc7', 紫: '#8a5cc7', brown: '#9a6a3a', 褐: '#9a6a3a', 碘: '#9a5a2a', 無色: '#cfe3f2', clear: '#cfe3f2', milky: '#e9e9ee', 白: '#e9e9ee', 乳白: '#e9e9ee', black: '#3a3a40', 黑: '#3a3a40' };
  const lc = (c, lab) => { const s = String(c || '').trim(); if (s) { if (LIQ[s]) return LIQ[s]; if (LIQ[s.toLowerCase()]) return LIQ[s.toLowerCase()]; for (const k in LIQ) if (k.length > 1 && s.includes(k)) return LIQ[k]; return col(s, 0); }
    const l = String(lab || ''); for (const k of ['酚酞', '硫酸銅', '碘', '乳白']) if (l.includes(k)) return LIQ[k]; return LIQ.water; };
  const TYPES = { beaker: ['beaker', '燒杯', 'cup'], flask: ['flask', 'erlenmeyer', 'conical', '錐形瓶', '三角瓶'], round: ['round', 'roundflask', 'round_flask', '圓底', '燒瓶'], tube: ['tube', 'testtube', 'test_tube', '試管'], cylinder: ['cylinder', 'graduated', '量筒'],
    burner: ['burner', 'lamp', 'alcohol', 'bunsen', '酒精燈', '本生燈', '燈'], thermometer: ['thermometer', '溫度計'], balance: ['balance', 'scale', '天平', '電子秤', '秤'], burette: ['burette', 'buret', '滴定管'], dropper: ['dropper', 'pipette', '滴管'],
    spring: ['spring', '彈簧', '彈簧秤'], weight: ['weight', 'mass', '砝碼', '重物', '鉤碼'], magnet: ['magnet', '磁鐵'], battery: ['battery', 'cell', '電池'], bulb: ['bulb', '燈泡'], stopwatch: ['stopwatch', 'timer', '碼錶', '計時器'], stand: ['stand', '鐵架'] };
  const typeOf = it => { const s = String(it.type || it.kind2 || it.what || it.obj || it.icon || it.label || '').toLowerCase(); if (s === 'bulb' || /燈泡/.test(s)) return 'bulb';
    for (const [k, ws] of Object.entries(TYPES)) if (ws.some(w => s === w)) return k; for (const [k, ws] of Object.entries(TYPES)) if (ws.some(w => w.length > 1 && s.includes(w))) return k; return 'beaker'; };
  /* 每種器材：寬、高（以 1 倍大小）、內部（液體）形狀 */
  const SZ = { beaker: [116, 134], flask: [124, 164], round: [118, 176], tube: [82, 156], cylinder: [76, 210], burner: [92, 128], thermometer: [26, 200], balance: [184, 64], burette: [40, 260], dropper: [26, 110], spring: [70, 300], weight: [70, 70], magnet: [180, 46], battery: [140, 50], bulb: [80, 150], stopwatch: [90, 112], stand: [110, 300] };
  const VESSEL = new Set(['beaker', 'flask', 'round', 'tube', 'cylinder']);
  const vShape = t => {   /* 外形路徑（原點在底部中央，y 往上為負）、內部、瓶口 y、瓶口半寬 */
    if (t === 'beaker') return { o: 'M-60,-136 Q-56,-131 -55,-126 L-55,-8 Q-55,0 -47,0 L47,0 Q55,0 55,-8 L55,-126 Q57,-131 64,-138', i: 'M-52,-124 L-52,-8 Q-52,-3 -46,-3 L46,-3 Q52,-3 52,-8 L52,-124 Z', top: -126, mw: 55, ih: 121 };
    if (t === 'flask') return { o: 'M-16,-164 L-16,-112 L-59,-14 Q-62,0 -48,0 L48,0 Q62,0 59,-14 L16,-112 L16,-164', i: 'M-13,-160 L-13,-112 L-56,-14 Q-58,-3 -47,-3 L47,-3 Q58,-3 56,-14 L13,-112 L13,-160 Z', top: -164, mw: 16, ih: 157 };
    if (t === 'round') return { o: 'M-13,-176 L-13,-112 A56,56 0 1 0 13,-112 L13,-176', i: 'M-10,-174 L-10,-110 A53,53 0 1 0 10,-110 L10,-174 Z', top: -176, mw: 13, ih: 170, ring: 1 };
    if (t === 'tube') return { o: 'M-15,-156 L-15,-22 A15,15 0 0 0 15,-22 L15,-156', i: 'M-12,-154 L-12,-22 A12,12 0 0 0 12,-22 L12,-154 Z', top: -156, mw: 15, ih: 145, rack: 1 };
    return { o: 'M-21,-210 L-21,-12 L21,-12 L21,-210', i: 'M-18,-206 L-18,-14 L18,-14 L18,-206 Z', top: -210, mw: 21, ih: 192, foot: 1 }; };
  let UID = 0;
  const ZHN = { beaker: '燒杯', flask: '錐形瓶', 'erlenmeyer flask': '錐形瓶', 'round flask': '燒瓶', round: '燒瓶', 'test tube': '試管', tube: '試管', cylinder: '量筒', 'graduated cylinder': '量筒', burner: '酒精燈', 'bunsen burner': '本生燈', 'alcohol lamp': '酒精燈', thermometer: '溫度計', balance: '電子秤', scale: '電子秤', burette: '滴定管', dropper: '滴管', pipette: '滴管', spring: '彈簧', weight: '砝碼', magnet: '磁鐵', battery: '電池', bulb: '燈泡', stopwatch: '碼錶' };
  const glassDefs = (defs, u) => {
    const g = el('linearGradient', { id: u + 'gl', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
    [[0, .42], [.18, .14], [.55, .06], [.85, .2], [1, .45]].forEach(([o, a]) => el('stop', { offset: o, 'stop-color': '#bcd6e8', 'stop-opacity': a }, g));
    const s = el('radialGradient', { id: u + 'sh', cx: .5, cy: .5, r: .5 }, defs); el('stop', { offset: 0, 'stop-color': '#000', 'stop-opacity': .26 }, s); el('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0 }, s);
    const m = el('linearGradient', { id: u + 'mt', x1: 0, y1: 0, x2: 1, y2: 0 }, defs); [[0, '#8d939b'], [.35, '#e4e7ea'], [.6, '#b4b9bf'], [1, '#7c828a']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, m));
    const b = el('linearGradient', { id: u + 'br', x1: 0, y1: 0, x2: 1, y2: 0 }, defs); [[0, '#a8862e'], [.4, '#f0d27a'], [.7, '#c9a548'], [1, '#8f6f22']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, b));
    const w = el('linearGradient', { id: u + 'wd', x1: 0, y1: 0, x2: 0, y2: 1 }, defs); [[0, '#efe7d8'], [1, '#d9ccb3']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, w));
    const f = el('radialGradient', { id: u + 'fl', cx: .5, cy: .72, r: .6 }, defs); [[0, '#fff6c2'], [.45, '#ffc94a'], [1, '#ff7a1a']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, f));
    const gl = el('radialGradient', { id: u + 'gw', cx: .5, cy: .5, r: .5 }, defs); el('stop', { offset: 0, 'stop-color': '#ffe27a', 'stop-opacity': .85 }, gl); el('stop', { offset: 1, 'stop-color': '#ffe27a', 'stop-opacity': 0 }, gl); };
  const shadow = (g, u, w, y) => el('ellipse', { cx: 0, cy: (y || 0) + 2, rx: w * .62, ry: 9, fill: `url(#${u}sh)` }, g);
  const anim = (node, a) => el('animate', { repeatCount: 'indefinite', ...a }, node);

  /* 液體＋效果（冒泡、沉澱、變色）畫在容器內部的 clipPath 裡 */
  const liquid = (g, lv, defs, u, t, it, id, c) => {
    const S = vShape(t), f = Math.max(0, Math.min(1, it.fill != null ? num(it.fill) : it.level != null ? num(it.level) : t === 'round' || t === 'flask' ? .38 : .5)); if (!(f > 0)) return null;
    const cp = el('clipPath', { id: u + 'c' + id }, defs); el('path', { d: S.i }, cp);
    const y0 = -3 - S.ih * f + (t === 'tube' ? 0 : 0), lg = el('g', { 'clip-path': `url(#${u}c${id})` }, g);
    const r = el('rect', { x: -70, y: y0, width: 140, height: -y0 + 4, fill: c, 'fill-opacity': .62 }, lg);
    el('rect', { x: -70, y: y0, width: 140, height: 5, fill: '#fff', 'fill-opacity': .35 }, lg);
    if (it.to || it.change) { const c2 = lc(it.to || it.change); el('animate', { attributeName: 'fill', from: c, to: c2, begin: '.8s', dur: '2.6s', fill: 'freeze' }, r); }
    if (it.precipitate || it.solid || it.沉澱) { const pc = it.precipitate && typeof it.precipitate === 'string' ? lc(it.precipitate) : '#f3f3f3'; for (let k = 0; k < 14; k++) el('circle', { cx: (k * 37 % 80) - 40, cy: -6 - (k % 3) * 3, r: 3.2, fill: pc, stroke: '#9aa0a8', 'stroke-width': .6 }, lg);
      const fl = live(lv, 'lab' + id + 'p'); fl.setAttribute('clip-path', `url(#${u}c${id})`); for (let k = 0; k < 5; k++) { const ci = el('circle', { cx: k * 17 - 34, cy: y0 + 8, r: 2.6, fill: pc, stroke: '#9aa0a8', 'stroke-width': .5 }, fl); anim(ci, { attributeName: 'cy', values: `${y0 + 8};-8`, dur: (2.4 + k * .3) + 's', begin: k * .5 + 's' }); } }
    if (it.bubbles || it.boil || it.heat || it.gas) { const bl = live(lv, 'lab' + id + 'b'); bl.setAttribute('clip-path', `url(#${u}c${id})`); const n = it.boil || it.heat ? 9 : 6, hw = t === 'tube' || t === 'cylinder' ? 8 : t === 'round' || t === 'flask' ? 30 : 40;
      for (let k = 0; k < n; k++) { const x = ((k * 53) % (2 * hw)) - hw, rr = 2.5 + (k % 3) * 1.6, ci = el('circle', { cx: x, cy: -6, r: rr, fill: '#fff', 'fill-opacity': .55, stroke: '#fff', 'stroke-width': 1, opacity: 0 }, bl);
        anim(ci, { attributeName: 'cy', values: `-6;${y0 + 4}`, dur: (1.3 + (k % 4) * .35) + 's', begin: (k * .27) + 's' }); anim(ci, { attributeName: 'opacity', values: '0;.9;.9;0', keyTimes: '0;.1;.85;1', dur: (1.3 + (k % 4) * .35) + 's', begin: (k * .27) + 's' }); } }
    return { y0, c }; };
  const vessel = (g, lv, defs, u, t, it, id, c) => {
    const S = vShape(t);
    if (S.rack) { el('rect', { x: -40, y: -64, width: 80, height: 12, rx: 3, fill: `url(#${u}wd)`, stroke: '#a89878', 'stroke-width': 1.2 }, g); el('rect', { x: -40, y: -6, width: 80, height: 6, rx: 2, fill: `url(#${u}wd)`, stroke: '#a89878', 'stroke-width': 1.2 }, g); el('rect', { x: -38, y: -64, width: 6, height: 60, fill: '#d9ccb3' }, g); el('rect', { x: 32, y: -64, width: 6, height: 60, fill: '#d9ccb3' }, g); }
    if (S.ring) el('ellipse', { cx: 0, cy: -3, rx: 30, ry: 6, fill: '#b9a07a', stroke: '#8f7a58', 'stroke-width': 1.2 }, g);
    if (S.foot) el('path', { d: 'M-36,0 L-30,-12 L30,-12 L36,0 Z', fill: '#cfe0ec', stroke: '#7d8a96', 'stroke-width': 1.6 }, g);
    const tg = el('g', { transform: S.rack ? 'translate(0,-8)' : null }, g);
    el('path', { d: S.o + (t === 'beaker' ? '' : ' Z'), fill: `url(#${u}gl)`, stroke: 'none' }, tg);
    const L = liquid(tg, lv, defs, u, t, it, id, c);
    el('path', { d: S.o, fill: 'none', stroke: '#6f7c88', 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, tg);
    el('path', { d: t === 'beaker' ? 'M-46,-112 L-46,-22' : t === 'flask' ? 'M-9,-150 L-9,-116' : t === 'round' ? 'M-30,-92 Q-44,-62 -34,-32' : t === 'tube' ? 'M-8,-146 L-8,-34' : 'M-13,-196 L-13,-24', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: .75, fill: 'none' }, tg);
    if (t === 'beaker' || t === 'cylinder') { const n = t === 'beaker' ? 4 : 8, h = S.ih; for (let k = 1; k <= n; k++) { const y = -3 - h * k / (n + 1), x0 = t === 'beaker' ? 30 : 6; el('line', { x1: x0, y1: y, x2: x0 + (k % 2 ? 10 : 16), y2: y, stroke: '#6f7c88', 'stroke-width': 1.4, opacity: .7 }, tg); } }
    if (it.cork || it.stopper) el('path', { d: `M${-S.mw - 3},${S.top - 14} L${S.mw + 3},${S.top - 14} L${S.mw},${S.top + 6} L${-S.mw},${S.top + 6} Z`, fill: '#b98c5a', stroke: '#8a6236', 'stroke-width': 1.4 }, tg);
    if (it.steam || it.boil || it.vapor) { const sl = live(lv, 'lab' + id + 's'); for (let k = 0; k < 3; k++) { const x = (k - 1) * Math.min(18, S.mw * .7), pth = el('path', { d: `M${x},${S.top - 8 + (S.rack ? -8 : 0)} q-8,-14 0,-28 q8,-14 0,-28`, fill: 'none', stroke: '#b8c0c8', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0 }, sl);
      el('animateTransform', { attributeName: 'transform', type: 'translate', values: '0 0;0 -26', dur: '2.4s', begin: k * .8 + 's', repeatCount: 'indefinite' }, pth); anim(pth, { attributeName: 'opacity', values: '0;.7;0', dur: '2.4s', begin: k * .8 + 's' }); } }
    return { S, L, lift: S.rack ? 8 : 0 }; };

  const burner = (g, lv, u, id) => {
    el('path', { d: 'M-42,-8 Q-46,-52 -20,-60 L20,-60 Q46,-52 42,-8 Q42,0 32,0 L-32,0 Q-42,0 -42,-8 Z', fill: `url(#${u}gl)`, stroke: '#6f7c88', 'stroke-width': 2.2 }, g);
    el('path', { d: 'M-40,-30 Q-40,-8 -30,-4 L30,-4 Q40,-8 40,-30 Z', fill: '#cfe3f2', 'fill-opacity': .75 }, g);
    el('rect', { x: -10, y: -76, width: 20, height: 17, rx: 3, fill: `url(#${u}mt)`, stroke: '#6f747b', 'stroke-width': 1.2 }, g); el('line', { x1: 0, y1: -76, x2: 0, y2: -84, stroke: '#4a3a2a', 'stroke-width': 3 }, g);
    const fl = live(lv, 'lab' + id + 'f'), fg = el('g', { transform: 'translate(0,-82)' }, fl), fp = el('path', { d: 'M0,0 C-15,-10 -13,-30 0,-46 C13,-30 15,-10 0,0 Z', fill: `url(#${u}fl)`, opacity: .95 }, fg);
    el('animateTransform', { attributeName: 'transform', type: 'scale', values: '1 1;0.92 1.08;1.04 .95;1 1', dur: '.9s', repeatCount: 'indefinite' }, fp);
    el('path', { d: 'M0,-2 C-6,-8 -5,-18 0,-24 C5,-18 6,-8 0,-2 Z', fill: '#7fb3ff', opacity: .55 }, fg); };
  const tripod = (g, u, h) => { [[-46, 0], [46, 0]].forEach(([x]) => el('line', { x1: x * .8, y1: -h, x2: x, y2: 0, stroke: '#5c6168', 'stroke-width': 4, 'stroke-linecap': 'round' }, g));
    el('rect', { x: -58, y: -h - 4, width: 116, height: 6, rx: 2, fill: `url(#${u}mt)`, stroke: '#5c6168', 'stroke-width': 1 }, g);
    for (let k = -50; k <= 50; k += 10) el('line', { x1: k, y1: -h - 4, x2: k, y2: -h + 2, stroke: '#8a9097', 'stroke-width': 1 }, g); };
  const thermo = (g, lv, u, it, id, H) => {
    H = H || 190; const lo = num(it.min != null ? it.min : 0) || 0, hi = num(it.max != null ? it.max : 100) || 100, v = it.temp != null ? num(it.temp) : it.value != null ? num(it.value) : (lo + hi) / 2, f = Math.max(.03, Math.min(1, (v - lo) / ((hi - lo) || 1)));
    el('path', { d: `M-7,${-H} L-7,-18 A11,11 0 1 0 7,-18 L7,${-H} A7,7 0 0 0 -7,${-H} Z`, fill: '#f4f8fb', stroke: '#6f7c88', 'stroke-width': 1.8 }, g);
    el('circle', { cx: 0, cy: -11, r: 8, fill: '#e0533d' }, g); const col0 = el('rect', { x: -3, y: -18 - (H - 26) * f, width: 6, height: (H - 26) * f, fill: '#e0533d' }, g);
    if (it.to != null && isFinite(num(it.to))) { const f2 = Math.max(.03, Math.min(1, (num(it.to) - lo) / ((hi - lo) || 1))); el('animate', { attributeName: 'height', from: (H - 26) * f, to: (H - 26) * f2, begin: '.8s', dur: '3s', fill: 'freeze' }, col0); el('animate', { attributeName: 'y', from: -18 - (H - 26) * f, to: -18 - (H - 26) * f2, begin: '.8s', dur: '3s', fill: 'freeze' }, col0); }
    for (let k = 1; k < 10; k++) el('line', { x1: 7, y1: -18 - (H - 26) * k / 10, x2: k % 5 ? 11 : 14, y2: -18 - (H - 26) * k / 10, stroke: '#6f7c88', 'stroke-width': 1.2 }, g);
    return { v, f }; };
  const fmtV = v => { const n = +v; return isFinite(n) ? (Math.abs(n) >= 100 ? n.toFixed(0) : String(+n.toFixed(2))) : String(v); };

  R.lab = async p => {
    p = p || {}; const dk = document.documentElement.classList.contains('dk'), IK = dk ? '#e6e6ea' : INK, SB2 = dk ? '#a0a0aa' : SUB, u = 'lb' + (UID++).toString(36) + Math.random().toString(36).slice(2, 5), sv = el('svg', {}), defs = el('defs', {}, sv); glassDefs(defs, u);
    /* 只寫實驗名稱（"setup":"titration"／"滴定"）：引擎自己把整套器材擺好，不要畫一個寫著 titration 的燒杯 */
    { const q = p.items || p.objects || p.apparatus || p.setup || p.equipment || p.name || p.type, one = Array.isArray(q) && q.length === 1 ? q[0] : q, nmS = typeof one === 'string' ? one : one && typeof one === 'object' && !Array.isArray(one) ? String(one.type || one.name || '') : '';
      const PRE = [[/titrat|滴定/i, () => [{ type: 'flask', id: 'f', label: '待測酸＋酚酞', color: '#f4f8ff', to: '#ff9ccf', fill: .35 }, { type: 'burette', over: 'f', label: '標準鹼液' }]],
        [/distill|蒸餾/i, () => [{ type: 'round', id: 'a', label: '混合液', heat: true, boil: true }, { type: 'thermometer', in: 'a', temp: 78 }, { type: 'beaker', label: '餾出液', fill: .25 }]],
        [/electroly|電解/i, () => [{ type: 'beaker', id: 'a', label: '電解液', bubbles: true, fill: .75 }, { type: 'battery', label: '電池' }]],
        [/boil|沸|加熱/i, () => [{ type: 'beaker', id: 'a', label: '水', heat: true, boil: true, steam: true }, { type: 'thermometer', in: 'a', temp: 25, to: 100 }]],
        ];
      if (/distill|蒸餾/i.test(nmS) && R.distillation) return R.distillation({ ...p, kind: 'distillation' });
      if (/pendul|單擺/i.test(nmS) && R.shm) return R.shm({ kind: 'shm', type: 'pendulum' });
      if (nmS && !/beaker|flask|tube|燒杯|試管|錐形瓶/i.test(nmS)) { const h = PRE.find(([re]) => re.test(nmS)); if (h) p = { ...p, items: h[1]() }; } }
    const L0 = arr(p.items || p.objects || p.apparatus || p.setup || p.equipment).filter(x => x != null).map((x, i) => { const o = typeof x === 'string' ? { type: x, label: ZHN[x.toLowerCase().trim()] || x } : { ...x }; if (o.label == null && o.name && ZHN[String(o.name).toLowerCase()]) o.label = ZHN[String(o.name).toLowerCase()]; o.id = String(o.id != null && o.id !== '' ? o.id : 'i' + i); o.t = typeof (o) === 'object' ? typeOf(o) : 'beaker'; return o; });
    if (!L0.length) throw new Error('lab 沒有器材');
    { const bu = L0.filter(o => o.t === 'burette'), v = L0.filter(o => o.t === 'flask' || o.t === 'beaker'); if (bu.length === 1 && v.length === 1 && !bu[0].over && !bu[0].in && L0.length === 2) { bu[0].over = v[0].id; if (v[0].fill == null) v[0].fill = .35; } }   /* 滴定管和錐形瓶一起出現：架在瓶口上方滴，不要並排站在桌上 */
    const byId = new Map(L0.map(o => [o.id, o])), par = o => { const r = o.in != null ? 'in' : o.on != null ? 'on' : o.over != null ? 'over' : o.pour != null || o.pours != null || o.into != null ? 'pour' : null; if (!r) return null; const t = String(o[r === 'pour' ? (o.pour != null ? 'pour' : o.pours != null ? 'pours' : 'into') : r]); return byId.has(t) && t !== o.id ? [r, t] : null; };
    const top = L0.filter(o => !par(o)), kids = id => L0.filter(o => { const q = par(o); return q && q[1] === id; });
    if (dk) sv.classList.add('realc'); const bench = el('g', { 'data-k': 'lab:bench' }, sv); let x = 0, row = 0; const pos = new Map(), rows = [[]], lim = AW() < 700 ? Math.max(480, AW() * 1.05) : Math.max(760, AW() * 1.25);
    /* 版面：主器材一件一件排在桌上；有人往裡倒、上方有滴定管時左邊多留位子 */
    top.forEach((o, i) => { const s = Math.max(.6, Math.min(1.6, num(o.size) || 1)), [w] = SZ[o.t] || [100], K = kids(o.id), padL = K.some(k => par(k)[0] === 'pour') ? 130 : K.some(k => par(k)[0] === 'over' && k.t === 'burette') ? 90 : 0, padR = K.some(k => par(k)[0] === 'in' && k.t === 'thermometer') ? 40 : 0;
      const need = padL + w * s + padR + (o.heat && VESSEL.has(o.t) ? Math.max(0, 132 - w * s) : 0); if (rows[row].length && x + need > lim) { row++; rows.push([]); x = 0; } rows[row].push(o);   /* 一排放不下（手機、器材多）：換到第二張桌子，不要整張縮到字看不清 */
      x += padL + w * s / 2 + (o.heat && VESSEL.has(o.t) ? Math.max(0, 66 - w * s / 2) : 0); pos.set(o.id, { x, s, row }); rows[row].w = x + w * s / 2; x += w * s / 2 + padR + 70 + (o.heat && VESSEL.has(o.t) ? Math.max(0, 66 - w * s / 2) : 0); });
    const total = Math.max(160, ...rows.map(r => (r.w || 0) + 30)), hOf = o => (SZ[o.t] || [0, 150])[1] * pos.get(o.id).s + (o.heat && VESSEL.has(o.t) ? 124 : 0) + (L0.some(k => { const q = par(k); return q && q[1] === o.id && q[0] === 'over'; }) ? 150 : 0) + (L0.some(k => { const q = par(k); return q && q[1] === o.id && q[0] === 'pour'; }) ? 70 : 0), RY = [0];
    for (let r = 1; r < rows.length; r++) RY[r] = RY[r - 1] + 120 + Math.max(...rows[r].map(hOf)) + 30;
    top.forEach(o => { pos.get(o.id).y = RY[pos.get(o.id).row]; });
    RY.forEach(ry => { el('rect', { x: -40, y: ry, width: total + 80, height: 16, rx: 6, fill: `url(#${u}wd)`, stroke: '#c9bb9f', 'stroke-width': 1 }, bench); el('rect', { x: -40, y: ry + 14, width: total + 80, height: 6, rx: 3, fill: '#c2b293', opacity: .7 }, bench); });
    const labels = [], place = new Map(); let minY = -60;
    const drawItem = (o, gx, gy, s, extra) => {   /* 回傳這件器材在畫面上的資訊（瓶口位置、液面） */
      const g = el('g', { 'data-k': 'lab:' + o.id, transform: `translate(${gx.toFixed(1)},${gy.toFixed(1)}) scale(${s})${extra || ''}` }, sv), c = lc(o.color, o.label), id = o.id, t = o.t; let info = { top: -(SZ[t] || [0, 100])[1], mw: 20, y0: null };
      const lvg = live(sv, 'lab' + id); lvg.setAttribute('transform', g.getAttribute('transform') + (t === 'tube' ? ' translate(0,-8)' : ''));
      if (!extra && !(o._onTop)) shadow(g, u, (SZ[t] || [100])[0]);
      if (VESSEL.has(t)) { const r = vessel(g, lvg, defs, u, t, o, id, c); info = { top: r.S.top - r.lift, mw: r.S.mw, y0: r.L ? r.L.y0 - r.lift : -10, c }; }
      else if (t === 'burner') { burner(g, lvg, u, id); info.top = -128; }
      else if (t === 'thermometer') { const r = thermo(g, lvg, u, o, id); info.top = -200; info.read = fmtV(r.v) + (o.unit || '°C'); }
      else if (t === 'balance') { el('rect', { x: -88, y: -44, width: 176, height: 44, rx: 10, fill: '#eceef1', stroke: '#8a9097', 'stroke-width': 1.6 }, g); el('rect', { x: -72, y: -56, width: 144, height: 10, rx: 4, fill: `url(#${u}mt)`, stroke: '#7c828a', 'stroke-width': 1 }, g);
        el('rect', { x: -50, y: -36, width: 100, height: 26, rx: 4, fill: '#20262c' }, g); txt(g, o.value != null ? fmtV(o.value) + ' ' + (o.unit || 'g') : '0.00 g', 0, -17, { size: 18, weight: 700, fill: '#8df0a5', k: 'lab:bv' + id }); info.top = -56; }
      else if (t === 'weight') { const m = Math.max(1, Math.min(4, Math.round(num(o.count) || 1))); for (let k = 0; k < m; k++) { const yy = -k * 22; el('rect', { x: -32, y: yy - 22, width: 64, height: 22, rx: 5, fill: `url(#${u}br)`, stroke: '#7a5d18', 'stroke-width': 1.4 }, g); } el('rect', { x: -4, y: -m * 22 - 16, width: 8, height: 16, fill: `url(#${u}br)`, stroke: '#7a5d18', 'stroke-width': 1 }, g); el('circle', { cx: 0, cy: -m * 22 - 20, r: 6, fill: 'none', stroke: '#7a5d18', 'stroke-width': 2.4 }, g); info.top = -m * 22 - 26; }
      else if (t === 'magnet') { el('rect', { x: -88, y: -44, width: 88, height: 40, rx: 4, fill: '#d84a3c', stroke: '#9b2a20', 'stroke-width': 1.4 }, g); el('rect', { x: 0, y: -44, width: 88, height: 40, rx: 4, fill: '#3f6fd0', stroke: '#22448e', 'stroke-width': 1.4 }, g); el('rect', { x: -86, y: -42, width: 172, height: 6, rx: 3, fill: '#fff', opacity: .3 }, g);
        txt(g, 'N', -44, -16, { size: 22, weight: 800, fill: '#fff' }); txt(g, 'S', 44, -16, { size: 22, weight: 800, fill: '#fff' }); info.top = -44; }
      else if (t === 'battery') { el('rect', { x: -64, y: -46, width: 122, height: 44, rx: 8, fill: '#2f3338', stroke: '#1d2024', 'stroke-width': 1.4 }, g); el('rect', { x: 18, y: -46, width: 40, height: 44, rx: 6, fill: '#d9a22a' }, g); el('rect', { x: 58, y: -32, width: 8, height: 16, rx: 2, fill: `url(#${u}mt)` }, g); el('rect', { x: -62, y: -43, width: 118, height: 7, rx: 3, fill: '#fff', opacity: .18 }, g);
        txt(g, '+', 38, -17, { size: 22, weight: 800, fill: '#2f3338' }); if (o.value != null || o.voltage != null) txt(g, fmtV(o.value != null ? o.value : o.voltage) + ' ' + (o.unit || 'V'), -22, -17, { size: 18, weight: 700, fill: '#fff', k: 'lab:bt' + id }); info.top = -46; }
      else if (t === 'bulb') { const on = o.on === true || o.lit || o.light || o.state === 'on' || o.亮; if (on) { const gl = live(sv, 'lab' + id + 'g'); gl.setAttribute('transform', g.getAttribute('transform')); const ci = el('circle', { cx: 0, cy: -100, r: 70, fill: `url(#${u}gw)` }, gl); anim(ci, { attributeName: 'r', values: '62;74;62', dur: '2.2s' }); }
        el('rect', { x: -26, y: -16, width: 52, height: 16, rx: 4, fill: '#3a3f45' }, g); el('rect', { x: -15, y: -54, width: 30, height: 40, rx: 4, fill: `url(#${u}mt)`, stroke: '#6f747b', 'stroke-width': 1 }, g); for (let k = 0; k < 4; k++) el('line', { x1: -15, y1: -48 + k * 9, x2: 15, y2: -44 + k * 9, stroke: '#7c828a', 'stroke-width': 1.4 }, g);
        el('path', { d: 'M-15,-54 C-48,-80 -40,-140 0,-140 C40,-140 48,-80 15,-54 Z', fill: on ? '#fff6cf' : `url(#${u}gl)`, stroke: '#6f7c88', 'stroke-width': 2 }, g); el('path', { d: 'M-6,-56 L-6,-92 L-2,-100 L2,-92 L6,-100 L10,-92 L6,-56', fill: 'none', stroke: on ? '#ff8a1a' : '#7c828a', 'stroke-width': on ? 2.6 : 1.6 }, g); el('path', { d: 'M-24,-112 Q-30,-96 -22,-82', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none', opacity: .8 }, g); info.top = -140; }
      else if (t === 'stopwatch') { el('rect', { x: -7, y: -110, width: 14, height: 14, rx: 3, fill: `url(#${u}mt)` }, g); el('circle', { cx: 0, cy: -54, r: 44, fill: `url(#${u}mt)`, stroke: '#5c6168', 'stroke-width': 1.6 }, g); el('circle', { cx: 0, cy: -54, r: 36, fill: '#fbfbfc', stroke: '#9aa0a8', 'stroke-width': 1 }, g);
        for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; el('line', { x1: Math.sin(a) * 30, y1: -54 - Math.cos(a) * 30, x2: Math.sin(a) * 35, y2: -54 - Math.cos(a) * 35, stroke: '#5c6168', 'stroke-width': k % 3 ? 1.2 : 2.4 }, g); }
        const hl = live(sv, 'lab' + id + 'h'); hl.setAttribute('transform', g.getAttribute('transform')); const hd = el('line', { x1: 0, y1: -54, x2: 0, y2: -84, stroke: '#e0533d', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, hl); el('animateTransform', { attributeName: 'transform', type: 'rotate', from: '0 0 -54', to: '360 0 -54', dur: '6s', repeatCount: 'indefinite' }, hd);
        el('circle', { cx: 0, cy: -54, r: 3.5, fill: '#3a3f45' }, g); if (o.value != null) info.read = fmtV(o.value) + ' ' + (o.unit || 's'); info.top = -110; }
      else if (t === 'spring') { const k = Math.max(0, Math.min(2, num(o.stretch != null ? o.stretch : o.ext) || .5)), Ls = 90 + 60 * k, top0 = -290;
        el('rect', { x: -48, y: top0 - 10, width: 96, height: 10, rx: 3, fill: `url(#${u}mt)`, stroke: '#5c6168', 'stroke-width': 1 }, g); el('line', { x1: -44, y1: top0, x2: -44, y2: 0, stroke: '#7c828a', 'stroke-width': 5 }, g); el('rect', { x: -60, y: -6, width: 50, height: 6, rx: 2, fill: '#5c6168' }, g);
        const sp = el('g', { transform: `translate(0,${top0})` }, (o.osc || o.oscillate || o.振動) ? live(sv, 'lab' + id + 'o') : g); if (sp.parentNode !== g) sp.parentNode.setAttribute('transform', g.getAttribute('transform'));
        const n = 12, pts = [`M0,0 L0,8`]; for (let q = 0; q < n; q++) pts.push(`L${q % 2 ? -14 : 14},${8 + (Ls - 16) * (q + .5) / n}`); pts.push(`L0,${Ls - 8} L0,${Ls}`);
        const inner = el('g', {}, sp); el('path', { d: pts.join(' '), fill: 'none', stroke: '#6f747b', 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, inner);
        const mg = el('g', { transform: `translate(0,${Ls})` }, sp); el('rect', { x: -26, y: 0, width: 52, height: 44, rx: 6, fill: `url(#${u}br)`, stroke: '#7a5d18', 'stroke-width': 1.4 }, mg); if (o.value != null || o.mass != null) txt(mg, fmtV(o.value != null ? o.value : o.mass) + ' ' + (o.unit || 'g'), 0, 28, { size: 16, weight: 800, fill: '#5a4410', k: 'lab:sm' + id });
        if (sp.parentNode !== g) { el('animateTransform', { attributeName: 'transform', type: 'scale', values: '1 1;1 1.22;1 1', dur: '1.6s', repeatCount: 'indefinite', calcMode: 'spline', keyTimes: '0;.5;1', keySplines: '.45 0 .55 1;.45 0 .55 1' }, inner);
          el('animateTransform', { attributeName: 'transform', type: 'translate', values: `0 ${Ls};0 ${Ls * 1.22 - 4};0 ${Ls}`, dur: '1.6s', repeatCount: 'indefinite', calcMode: 'spline', keyTimes: '0;.5;1', keySplines: '.45 0 .55 1;.45 0 .55 1' }, mg); }
        info.top = top0 - 10; }
      else if (t === 'stand') { el('rect', { x: -55, y: -10, width: 110, height: 10, rx: 3, fill: '#5c6168' }, g); el('rect', { x: -40, y: -300, width: 7, height: 292, fill: `url(#${u}mt)` }, g); el('rect', { x: -40, y: -200, width: 70, height: 8, rx: 2, fill: '#6f747b' }, g); el('path', { d: 'M30,-206 q14,0 14,10 q0,10 -14,10', fill: 'none', stroke: '#5c6168', 'stroke-width': 4 }, g); info.top = -300; }
      else if (t === 'dropper') { el('path', { d: 'M-12,-110 Q-14,-80 -9,-74 L9,-74 Q14,-80 12,-110 Q0,-124 -12,-110 Z', fill: '#d0453b', stroke: '#9b2a20', 'stroke-width': 1.4 }, g); el('path', { d: 'M-6,-74 L-6,-14 L-2,0 L2,0 L6,-14 L6,-74', fill: `url(#${u}gl)`, stroke: '#6f7c88', 'stroke-width': 1.8 }, g);
        el('rect', { x: -4, y: -40, width: 8, height: 30, fill: lc(o.color, o.label), opacity: .7 }, g); info.top = -124; }
      else if (t === 'burette') { el('rect', { x: -10, y: -260, width: 20, height: 220, rx: 3, fill: `url(#${u}gl)`, stroke: '#6f7c88', 'stroke-width': 1.8 }, g); el('rect', { x: -8, y: -250 + 210 * (1 - Math.max(.05, Math.min(1, num(o.fill) || .75))), width: 16, height: 210 * Math.max(.05, Math.min(1, num(o.fill) || .75)), fill: lc(o.color, o.label), opacity: .6 }, g);
        for (let q = 1; q < 11; q++) el('line', { x1: 2, y1: -260 + q * 20, x2: q % 5 ? 8 : 10, y2: -260 + q * 20, stroke: '#6f7c88', 'stroke-width': 1 }, g);
        el('rect', { x: -14, y: -40, width: 28, height: 10, rx: 3, fill: '#3a7fd0' }, g); el('path', { d: 'M-4,-30 L-2,0 L2,0 L4,-30 Z', fill: `url(#${u}gl)`, stroke: '#6f7c88', 'stroke-width': 1.4 }, g); info.top = -260; }
      place.set(o.id, { g, gx, gy, s, info, base: o._base }); minY = Math.min(minY, gy + info.top * s); return place.get(o.id); };
    top.forEach(o => { const { x: px, s, y: ry } = pos.get(o.id); let gy = ry;
      if (o.heat && VESSEL.has(o.t)) { const hg = el('g', { 'data-k': 'lab:heat' + o.id, transform: `translate(${px},${ry})` }, sv); shadow(hg, u, 110); tripod(hg, u, 120); const bg = el('g', { transform: 'translate(0,0) scale(.82)' }, hg); burner(bg, (() => { const l = live(sv, 'lab' + o.id + 'hb'); l.setAttribute('transform', `translate(${px},${ry}) scale(.82)`); return l; })(), u, o.id + 'hb'); gy = ry - 124; o._onTop = 1; o.bubbles = o.bubbles !== false; }
      o._base = ry; drawItem(o, px, gy, s); });
    /* 子器材：放進（溫度計）、放上（天平上的燒杯）、上方（滴管、滴定管）、倒入 */
    L0.filter(o => par(o)).forEach(o => { const [rel, pid] = par(o), P = place.get(pid); if (!P) return; const { gx, gy, s } = P, I = P.info;
      if (rel === 'on') { o._onTop = 1; const q = drawItem(o, gx, gy + I.top * s, s * .8); return q; }
      if (rel === 'in') { if (o.t === 'thermometer') { const H = 190, bx = gx + I.mw * s * .45, by = gy + (I.y0 != null ? Math.min(-14, I.y0 + 60) : -20) * s; const g = el('g', { 'data-k': 'lab:' + o.id, transform: `translate(${bx.toFixed(1)},${by.toFixed(1)}) rotate(8) scale(${s * .9})` }, sv); const r = thermo(g, sv, u, o, o.id, H); const rd = fmtV(r.v) + (o.unit || '°C'); labels.push({ x: bx + 30, y: by - H * s * .8, t: o.label && !/溫度計|thermometer/i.test(o.label) ? o.label + ' ' + rd : rd, side: 1, id: o.id }); return; }
        o._onTop = 1; drawItem(o, gx, gy + (I.y0 != null ? I.y0 : -20) * s, s * .5); return; }
      if (rel === 'over') { o._onTop = 1; const tx = gx, ty = gy + (I.top - 16) * s; const sz = SZ[o.t] || [30, 120];
        if (o.t === 'burette') { const sx = tx - 78 * s, by0 = P.base != null ? P.base : 0, hh = (by0 - ty) / s; const st = el('g', { 'data-k': 'lab:st' + o.id, transform: `translate(${sx.toFixed(1)},${by0}) scale(${s})` }, sv); el('rect', { x: -40, y: -10, width: 120, height: 10, rx: 3, fill: '#5c6168' }, st); el('rect', { x: -4, y: -(hh + 300), width: 8, height: hh + 292, fill: `url(#${u}mt)` }, st); el('rect', { x: -4, y: -(hh + 150), width: 82, height: 8, rx: 2, fill: '#6f747b' }, st); }
        drawItem(o, tx, ty, s); const lvd = live(sv, 'lab' + o.id + 'd'), c = lc(o.color, o.label), surf = (I.y0 != null ? gy + I.y0 * s : ty + 40), from = ty + 4;
        for (let k = 0; k < 2; k++) { const d = el('ellipse', { cx: tx, cy: from, rx: 3.6, ry: 4.6, fill: c, opacity: 0 }, lvd); anim(d, { attributeName: 'cy', values: `${from};${surf}`, dur: '.9s', begin: k * .9 + 's', calcMode: 'spline', keyTimes: '0;1', keySplines: '.5 0 1 1' }); anim(d, { attributeName: 'opacity', values: '0;.9;.9;0', keyTimes: '0;.1;.9;1', dur: '.9s', begin: k * .9 + 's' }); }
        const rp = el('ellipse', { cx: tx, cy: surf, rx: 2, ry: 1, fill: 'none', stroke: c, 'stroke-width': 1.6, opacity: 0 }, lvd); anim(rp, { attributeName: 'rx', values: '2;16', dur: '.9s', begin: '.85s' }); anim(rp, { attributeName: 'opacity', values: '.8;0', dur: '.9s', begin: '.85s' });
        return; }
      if (rel === 'pour') { o._onTop = 1; const tx = gx - I.mw * s * .4, ty = gy + I.top * s; const sh = vShape(VESSEL.has(o.t) ? o.t : 'beaker'), sx = tx - 70 * s, sy = ty - 26 * s;
        /* 傾斜 55°：讓杯口右上角（倒出口）剛好在目標瓶口上方 */ const q = drawItem({ ...o, t: VESSEL.has(o.t) ? o.t : 'beaker', fill: o.fill != null ? o.fill : .35 }, sx, sy, s * .85, ' rotate(55)');
        const a = 55 * Math.PI / 180, lx = sh.mw + 6, ly = sh.top, spx = sx + (lx * Math.cos(a) - ly * Math.sin(a)) * s * .85, spy = sy + (lx * Math.sin(a) + ly * Math.cos(a)) * s * .85, surf = I.y0 != null ? gy + I.y0 * s : gy - 20, c = lc(o.color, o.label);
        const ls = live(sv, 'lab' + o.id + 'w'), st = el('path', { d: `M${spx.toFixed(1)},${spy.toFixed(1)} Q${(spx + 10).toFixed(1)},${(spy + 6).toFixed(1)} ${(tx + 2).toFixed(1)},${((spy + surf) / 2).toFixed(1)} L${(tx + 2).toFixed(1)},${surf.toFixed(1)}`, fill: 'none', stroke: c, 'stroke-width': 5, 'stroke-linecap': 'round', opacity: .75, 'stroke-dasharray': '14 8' }, ls);
        anim(st, { attributeName: 'stroke-dashoffset', values: '44;0', dur: '.5s' }); labels.push({ x: sx - 58 * s, y: sy + 20 * s, t: o.label || '', note: o.note, side: 0, id: o.id }); return; } });
    /* 名字寫在桌面下方（主器材）；子器材寫在旁邊 */
    top.forEach(o => { const { x: px, y: ry } = pos.get(o.id), P = place.get(o.id); let t = o.label != null ? String(o.label) : ''; if (P && P.info.read && t.indexOf(P.info.read) < 0) t = t ? t + ' ' + P.info.read : P.info.read;
      const kidsOn = L0.filter(k => { const q = par(k); return q && q[1] === o.id && q[0] !== 'pour' && !(q[0] === 'in' && k.t === 'thermometer'); }).map(k => k.label).filter(Boolean);
      const ls = wrap(t, 20, Math.max(150, (SZ[o.t] || [100])[0] * 1.15 + 40)).slice(0, 2); ls.forEach((s2, j) => txt(sv, s2, px, ry + 46 + j * 25, { size: 20, weight: 700, fill: IK, k: 'lab:l' + o.id + j }));
      let y = ry + 46 + ls.length * 25; if (kidsOn.length) { txt(sv, '＋' + kidsOn.join('、'), px, y, { size: 17, fill: SB2, k: 'lab:k' + o.id }); y += 22; }
      if (o.note) wrap(String(o.note), 17, 170).slice(0, 2).forEach((s2, j) => txt(sv, s2, px, y + j * 22, { size: 17, fill: SB2, k: 'lab:n' + o.id + j })); });
    labels.forEach(l => { if (!l.t) return; txt(sv, l.t, l.x, l.y, { anchor: l.side ? 'start' : 'end', size: 18, weight: 700, fill: IK, k: 'lab:c' + l.id }); if (l.note) txt(sv, String(l.note), l.x, l.y + 22, { anchor: l.side ? 'start' : 'end', size: 16, fill: SB2, k: 'lab:cn' + l.id }); });
    if (p.title) txt(sv, String(p.title), -30, minY - (L0.some(o => o.steam || o.boil || o.vapor) ? 78 : 34), { anchor: 'start', size: 21, weight: 700, fill: SB2, k: 'lab:t' });
    if (p.result || p.observe) { const rs = String(p.result || p.observe); txt(sv, rs, total / 2, RY[RY.length - 1] + 120, { size: 20, weight: 700, fill: ACC, k: 'lab:r' }); }
    sv.setAttribute('data-placelabels', '1'); return sv; };
  /* 模型常寫的別名 */
  ['experiment', 'apparatus', 'lab_setup', 'labsetup', 'laboratory', 'lab_bench', 'equipment', 'glassware', 'chem_lab', 'physics_lab', 'demo', '實驗', '實驗台', '器材'].forEach(k => { if (!R[k]) R[k] = q => R.lab({ ...q, kind: 'lab', as: k }); });

  /* 模型畫實驗時常用 scene＋線條圖示（beaker、flask、test tube…）：全部都是實驗器材、沒有箭頭時，改畫成實驗台（同一批器材、名字不變） */
  const ZH = [['燒杯', 'beaker'], ['錐形瓶', 'flask'], ['三角瓶', 'flask'], ['燒瓶', 'round'], ['試管', 'tube'], ['量筒', 'cylinder'], ['酒精燈', 'burner'], ['本生燈', 'burner'], ['溫度計', 'thermometer'], ['電子秤', 'balance'], ['天平', 'balance'], ['滴定管', 'burette'], ['滴管', 'dropper'], ['彈簧', 'spring'], ['砝碼', 'weight'], ['磁鐵', 'magnet'], ['電池', 'battery'], ['燈泡', 'bulb'], ['碼錶', 'stopwatch']];
  const EN = { beaker: 'beaker', flask: 'flask', 'erlenmeyer flask': 'flask', 'round flask': 'round', 'test tube': 'tube', 'test-pipe': 'tube', testtube: 'tube', 'graduated cylinder': 'cylinder', burner: 'burner', 'bunsen burner': 'burner', 'alcohol lamp': 'burner', thermometer: 'thermometer', balance: 'balance', scale: 'balance', burette: 'burette', dropper: 'dropper', pipette: 'dropper', spring: 'spring', magnet: 'magnet', battery: 'battery', bulb: 'bulb', lightbulb: 'bulb', 'light bulb': 'bulb', stopwatch: 'stopwatch' };
  const strict = it => { const ic = String(it.icon || it.type || '').toLowerCase().trim(); if (EN[ic]) return EN[ic]; const l = String(it.label || ''); for (const [k, t] of ZH) if (l.includes(k)) return t; return null; };
  { const f0 = R.scene; if (f0) R.scene = async p => { try { const I = Array.isArray(p && p.items) ? p.items.filter(x => x && typeof x === 'object') : [];
      if (window.__mixLab !== false && I.length >= 1 && I.length <= 8 && !(p.arrows || []).length && !p.bg && I.every(it => strict(it))) return await R.lab({ ...p, kind: 'lab', items: I.map((it, i) => ({ ...it, id: it.id != null && it.id !== '' ? it.id : 'i' + i, type: strict(it) })) }); } catch (e) { console.warn('scene→lab', e); }
    return f0(p); }; }
})();
