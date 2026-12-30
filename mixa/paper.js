/* 紙的風格（Richard 12/30：講歷史人物故事用剪紙場景、人物用真實的圖；不要多、不要怪、不可以卡、不可以變醜）
   papercut{ set:"宮殿|街道|山野|海港|東方宮殿", dusk?:true（氣氛沉重的時候）, sign?:"1793 年"（從上面垂下來的紙牌）,
             people:[{id, who:"路易十六", note?:"國王", out?:true（離開舞台，名牌留著）}]   1～4 個
             props?:[{id, icon:"皇冠|詔書|劍|旗子|書|船", at:"人物 id" 或 "地上"}]            東西換到誰手上，就飄到誰頭上
             hl?:"人物 id" }                                                                 鏡頭慢慢偏向他
   flip{ q:"問題", a:"答案", open?:false }       厚紙卡落下；下一句寫一樣的 q、a 加 open:true 就翻面
   跟其他圖一樣每一句寫完整；同一個 id 的人和東西會留在原地，只有變的才動。人物肖像在 people.js，沒有收的人畫成素色剪影，不會拿別人的臉頂替。
   順不順：每一層是一張獨立的紙，動的時候只移動、轉動、變淡，不重畫；影子是先畫好的，沒有模糊濾鏡；停下來就完全不動，不耗電。
   檢查：node mixa/test/paper.js */
(function () {
  if (!window.SB) return;
  const NS = 'http://www.w3.org/2000/svg', arr = v => v == null ? [] : Array.isArray(v) ? v : [v], str = v => v == null ? '' : String(v), S = new Map(), LAST = new Map(); let uid = 0;
  const h = (t, css, p) => { const e = document.createElement(t); if (css) e.style.cssText = css; if (p) p.appendChild(e); return e; };
  const ease = u => (SB.motion && SB.motion.ease || (x => x * x * x * (x * (6 * x - 15) + 10)))(u), soft = u => (SB.motion && SB.motion.soft || (x => 1 - (1 - x) ** 3))(u);
  const FF = '"Noto Sans TC","Noto Sans CJK TC","PingFang TC",system-ui,sans-serif', PAPER = '#fdfaf3', INK = '#3a2a26', GR = 'url(people/grain.webp)';
  const narrow = () => { const G = window.__GEN; return (G && typeof G.AW === 'function' ? G.AW() : 1200) < 760; };
  const DARK = c => { const n = parseInt(c.slice(1), 16), m = [58, 44, 66], k = .5; return '#' + [n >> 16, n >> 8 & 255, n & 255].map((v, i) => Math.round(v * (1 - k) + m[i] * k).toString(16).padStart(2, '0')).join(''); };

  /* ---- 一張剪出來的紙：影子（三圈淡淡的寬線，代替模糊）、紙面、受光的邊 ---- */
  const sheet = (d, c, o = {}) => `<g>${o.flat ? '' : [[26, .035], [15, .05], [6, .08]].map(([w, a]) => `<path d="${d}" transform="translate(${o.sx ?? 3},${o.sy ?? 5})" fill="#2a1410" fill-opacity="${a}" stroke="#2a1410" stroke-opacity="${a}" stroke-width="${w}" stroke-linejoin="round"/>`).join('')}<path d="${d}" fill="${c}" fill-rule="evenodd"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.6" stroke-linejoin="round"/></g>`;
  const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`, arch = (x, y, w, h) => `M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}Z`, rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const ridge = (W, H, L) => { let d = `M-80 ${H + 60}L-80 ${L[0]}`; const n = L.length - 1, st = (W + 160) / n; for (let i = 0; i < n; i++) { const x = -80 + st * i; d += `C${(x + st * .5).toFixed(0)} ${L[i]} ${(x + st * .5).toFixed(0)} ${L[i + 1]} ${(x + st).toFixed(0)} ${L[i + 1]}`; } return d + `L${W + 80} ${H + 60}Z`; };
  const cloud = (x, y, k) => `M${x} ${y}h${150 * k}a${20 * k} ${20 * k} 0 0 0 ${-14 * k} ${-36 * k}a${34 * k} ${34 * k} 0 0 0 ${-60 * k} ${-14 * k}a${26 * k} ${26 * k} 0 0 0 ${-46 * k} ${14 * k}a${19 * k} ${19 * k} 0 0 0 ${-30 * k} ${36 * k}Z`;
  const tree = (x, y, k) => `M${x - 5 * k} ${y}V${y - 40 * k}C${x - 46 * k} ${y - 44 * k} ${x - 40 * k} ${y - 130 * k} ${x} ${y - 158 * k}C${x + 40 * k} ${y - 130 * k} ${x + 46 * k} ${y - 44 * k} ${x + 5 * k} ${y - 40 * k}V${y}Z`;
  /* 佈景：每個地方由遠到近三層。W、H 是舞台大小，g 是地面高度；顏色同一組紙，才像同一本書 */
  const SETS = {
    palace: { sky: '#f4e2c6', sun: '#f3b562', far: '#e7c39c', mid: '#cf7f58', deco: '#a95a40', front: '#7d3a34',
      draw: (W, H, g, c) => { const m = W / 2, b = Math.min(W * .84, 960), x = m - b / 2, y = g - 215, n = Math.floor(b / 78), st = b / n; return {
        far: sheet(ridge(W, H, [g - 170, g - 235, g - 175, g - 250, g - 190, g - 225]), c.far),
        mid: sheet(`M${x} ${g + 60}V${y}h${b * .36}v-34h${b * .05}L${m} ${y - 104}L${m + b * .09} ${y - 34}h${b * .05}v34H${x + b}V${g + 60}Z` + rep(n, i => arch(x + st * i + st * .27, y + 40, st * .46, 86)), c.mid) + sheet(box(x - 14, y - 12, b + 28, 16), c.deco, { sy: 3 }) + rep(3, i => sheet(tree(x - 70 + i * 12 + i * 16, g + 40, .72 + i * .12), c.deco)) + rep(3, i => sheet(tree(x + b + 70 - i * 28, g + 40, .72 + i * .12), c.deco)) }; } },
    street: { sky: '#efe0cf', sun: '#eda86b', far: '#dcb79b', mid: '#b9715a', deco: '#8d4a42', front: '#5f3035',
      draw: (W, H, g, c) => { let d = `M-80 ${H + 60}V${g - 120}`, w = '', x = -80, i = 0; const HT = [150, 205, 170, 238, 160, 214, 184, 232, 156, 200], WD = [118, 104, 132, 96, 126, 110]; while (x < W + 80) { const bw = WD[i % 6], bh = HT[i % 10], t = g - bh; d += i % 3 === 1 ? `V${t}l${bw / 2} -46l${bw / 2} 46` : i % 3 === 2 ? `V${t}h${bw * .2}v-30h16v30H${x + bw}` : `V${t}l16 -26H${x + bw - 16}l16 26`; for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) w += box(x + bw * (.24 + q * .32), t + 24 + r * 46, bw * .18, 24); x += bw; i++; }
        let f = `M-80 ${H + 60}V${g - 230}`; const m = W * .5; f += `H${m - 92}V${g - 372}h66v64h52v-64h66V${g - 230}H${W + 80}V${H + 60}Z`; return { far: sheet(f + arch(m - 72, g - 350, 26, 50) + arch(m + 46, g - 350, 26, 50), c.far), mid: sheet(d + `V${H + 60}Z` + w, c.mid) }; } },
    hills: { sky: '#f3e6cd', sun: '#f0a95d', far: '#cfc59d', mid: '#97a577', deco: '#6f8463', front: '#4b5f50',
      draw: (W, H, g, c) => ({ far: sheet(ridge(W, H, [g - 150, g - 300, g - 190, g - 330, g - 210, g - 270, g - 160]), c.far), mid: sheet(ridge(W, H, [g - 160, g - 110, g - 190, g - 100, g - 170, g - 120]), c.mid) + rep(5, i => sheet(tree(W * (.05 + i * .035 + (i > 2 ? .72 : 0)), g + 30, .7 + (i * 37 % 40) / 100), c.deco)) }) },
    sea: { sky: '#e9ead9', sun: '#f2b36a', far: '#b9cfc8', mid: '#6fa3a6', deco: '#8d4a42', front: '#2f5f6b',
      draw: (W, H, g, c) => { const wave = (y, a, n) => { const st = (W + 160) / n; let d = `M-80 ${H + 60}V${y}`; for (let i = 0; i < n; i++) d += `q${st / 2} ${-a} ${st} 0`; return d + `V${H + 60}Z`; }, x = W * .74, y = g - 78; return { far: sheet(ridge(W, H, [g - 130, g - 190, g - 120, g - 96, g - 110, g - 104]), c.far), mid: sheet(`M${x - 110} ${y}H${x + 118}L${x + 86} ${y + 60}H${x - 82}Z`, c.deco) + sheet(box(x - 4, y - 190, 8, 192), c.deco) + sheet(`M${x - 74} ${y - 170}Q${x - 40} ${y - 90} ${x - 82} ${y - 22}H${x - 10}V${y - 170}Z M${x + 10} ${y - 182}Q${x + 104} ${y - 100} ${x + 92} ${y - 22}H${x + 10}Z`, PAPER) + sheet(wave(g - 40, 26, 13), c.mid) }; } },
    court: { sky: '#f5e4c4', sun: '#e98f55', far: '#dcc094', mid: '#b04a3a', deco: '#5b6b57', front: '#6b2b2a',
      draw: (W, H, g, c) => { const m = W / 2, b = Math.min(W * .74, 820), roof = (y, w, t) => `M${m - w / 2 - 46} ${y - 16}Q${m - w / 2 + 20} ${y - 14} ${m - w / 2 + 66} ${y - t}H${m + w / 2 - 66}Q${m + w / 2 - 20} ${y - 14} ${m + w / 2 + 46} ${y - 16}Q${m + w / 2 + 10} ${y + 14} ${m + w / 2 - 20} ${y + 12}H${m - w / 2 + 20}Q${m - w / 2 - 10} ${y + 14} ${m - w / 2 - 46} ${y - 16}Z`, n = 9; return { far: sheet(ridge(W, H, [g - 210, g - 270, g - 190, g - 285, g - 200, g - 260]), c.far) + sheet(cloud(W * .08, g - 300, 1), PAPER) + sheet(cloud(W * .78, g - 330, .9), PAPER), mid: sheet(box(m - b / 2, g - 150, b, 230) + rep(n - 1, i => box(m - b / 2 + b / n * (i + .22) + b / n * .28, g - 122, b / n * .5, 220)), c.mid) + sheet(roof(g - 152, b, 74), c.deco) + sheet(box(m - b * .3, g - 254, b * .6, 34), c.mid) + sheet(roof(g - 252, b * .66, 70), c.deco) }; } }
  };
  const SN = [[/海|港|船|sea|port|harbou?r/i, 'sea'], [/東方|中國|皇宮|紫禁|幕府|天皇|court/i, 'court'], [/山|野|田|戰場|鄉|hill|field|battle/i, 'hills'], [/街|城|市|廣場|巴黎|street|city|square/i, 'street'], [/宮|殿|議會|palace|hall/i, 'palace']];
  const setOf = p => { const t = str(p.set || p.place || p.scene); return SETS[t] ? t : (SN.find(([re]) => re.test(t)) || [0, 'palace'])[1]; };

  /* ---- 小道具：剪紙做的，一眼看得懂 ---- */
  const ICON = [
    [/冠|王位|crown/i, () => sheet('M12 78L4 26L30 48L50 10L70 48L96 26L88 78Z', '#e9b03f') + sheet(box(12, 70, 76, 15), '#c98a22', { sy: 2 }) + '<circle cx="50" cy="77" r="4.5" fill="#b0382f"/><circle cx="28" cy="77" r="3.6" fill="#fdfaf3"/><circle cx="72" cy="77" r="3.6" fill="#fdfaf3"/>'],
    [/詔|條約|宣言|契約|法|scroll|treaty/i, () => sheet(box(18, 16, 64, 70), PAPER) + sheet('M10 10H90V24H10Z M10 78H90V92H10Z', '#c08a52', { sy: 3 }) + '<path d="M29 38H71M29 50H71M29 62H56" stroke="#8a6a58" stroke-width="4" stroke-linecap="round"/>'],
    [/劍|刀|軍權|sword/i, () => sheet('M46 4L54 4L56 64H44Z', '#dfe3e6') + sheet('M28 62H72V71H28Z', '#c98a22', { sy: 3 }) + sheet(box(45, 71, 10, 23), '#7d3a34', { sy: 3 })],
    [/旗|flag/i, () => sheet(box(18, 6, 7, 90), '#8a5a3c') + sheet('M25 10Q48 0 62 12T94 12V52Q78 62 62 52T25 52Z', '#c2453a')],
    [/書|book/i, () => sheet('M8 22Q30 12 50 24Q70 12 92 22V80Q70 70 50 82Q30 70 8 80Z', PAPER) + '<path d="M50 26V80M18 36Q32 31 42 37M18 50Q32 45 42 51M58 37Q68 31 82 36M58 51Q68 45 82 50" stroke="#8a6a58" stroke-width="3.4" fill="none" stroke-linecap="round"/>'],
    [/船|ship/i, () => sheet('M8 66H92L80 88H22Z', '#8d4a42') + sheet('M48 8V60H18Q38 38 30 14Z M54 14Q88 34 82 60H54Z', PAPER)]
  ], iconOf = n => (ICON.find(([re]) => re.test(str(n))) || ICON[1])[1]();

  /* ---- 一句話的樣子 → 每張紙在哪裡（同一個 key 從這一句到下一句就是同一張紙） ---- */
  const same = (a, b) => str(a).replace(/\s/g, '') === str(b).replace(/\s/g, '');
  function plan(p) {
    const nar = narrow(), W = nar ? 640 : 1200, H = nar ? 700 : 600, g = H - (nar ? 118 : 96), E = new Map(), P = arr(p.people || p.items).map((q, i) => typeof q === 'string' ? { who: q } : q).filter(Boolean).slice(0, 4).map((q, i) => ({ ...q, id: str(q.id || q.who || q.name || i), who: str(q.who || q.name || q.label) })), n = Math.max(1, P.length), sn = setOf(p), dk = p.dusk || /沉|夜|暗|dusk|dark|tense/i.test(str(p.mood)), st = Math.min(W / n, nar ? 250 : 380), x0 = W / 2 - st * (n - 1) / 2, fh = Math.min(nar ? 330 : 372, st * (n > 2 ? 1.12 : 1.25)), HI = P.findIndex(q => q.id === str(p.hl) || same(q.who, p.hl));
    const X = i => x0 + st * i, look = HI < 0 ? 0 : Math.max(-1, Math.min(1, (W / 2 - X(HI)) / (W / 2))), key = sn + (dk ? '-d' : ''), lim = Math.max(0, (W - st * n) / 2), sf = m => Math.max(-lim, Math.min(lim, look * m)) /* 人多的時候鏡頭少偏一點，最旁邊的名牌才不會出框 */, add = (k, z, o) => E.set(k, { z, x: 0, y: 0, r: 0, s: 1, o: 1, sh: 0, ...o });
    add('sky:' + key, 0, { set: sn, dk, from: { o: 0 }, to: { o: 0 } });
    add('sun:' + key, 1, { set: sn, dk, x: look * 6, y: dk ? 34 : 0, from: { y: 150, o: 0 }, to: { y: 170, o: 0 } });
    add('far:' + key, 2, { set: sn, dk, x: look * 14, from: { y: 330 }, to: { y: 360 }, at: .15 });
    add('mid:' + key, 3, { set: sn, dk, x: look * 28, from: { y: 420 }, to: { y: 440 }, at: .3 });
    P.forEach((q, i) => { const x = X(i), hi = HI === i, out = !!q.out, pe = (window.PEOPLE || []).find(z => z.re.test(q.who)), w = pe ? fh * pe.w / pe.h : fh * .8;
      add('man:' + q.id, 10 + i, { man: q, pe, fh, w, x: x + sf(42), y: out ? fh * 1.12 : 0, s: hi || HI < 0 || out ? 1 : .94, r: 0, o: out ? 0 : 1, sh: hi ? 1 : .55, from: { y: fh * 1.12, r: -2.5 }, to: { y: fh * 1.12 }, at: .55 });
      add('tag:' + q.id, 40 + i, { tag: q, out, pe, x: x + sf(56), from: { y: 110 }, to: { y: 110 }, at: .95 }); });
    add('front:' + key, 30, { set: sn, dk, x: look * 56, from: { y: 130 }, to: { y: 0, o: 0 }, at: 0 });
    const up = arr(p.props).map(q => q && P.findIndex(z => z.id === str(q.at) || same(z.who, q.at))).filter(j => j >= 0 && !P[j].out).map(X), sx = nar ? 118 : 150;   /* 年代牌預設在左上，頭上有東西的人剛好在那裡就換到右上 */
    if (str(p.sign)) add('sign:' + p.sign, 50, { sign: str(p.sign), sx: [sx, W - sx, W / 2].find(v => up.every(u => Math.abs(u - v) > 170)) || sx, from: { y: -140, r: 3 }, to: { y: -150 }, at: .5 });
    arr(p.props).forEach((q, i) => { if (!q) return; const j = P.findIndex(z => z.id === str(q.at) || same(z.who, q.at)), k = str(q.id || q.icon || i), up = j >= 0 && !P[j].out, z = nar ? .74 : .92; add('prop:' + k, 60 + i, { prop: q, x: (j >= 0 ? X(j) : W / 2) + sf(50), y: up ? g - fh - 40 : g - 22, r: up ? 0 : -14, s: up ? z : z * .92, sh: up ? .8 : .2, from: { y: -120, o: 0, r: 6 }, to: { y: -140, o: 0 }, at: 1.3 }); });
    return { W, H, g, E, nar, st }; }

  /* ---- 把一張紙做出來 ---- */
  function make(k, e, Q) {
    const { W, H, g } = Q, SX = e.sx || 150, t = k.split(':')[0], d = h('div', 'position:absolute;left:0;top:0;will-change:transform;pointer-events:none'); d.dataset.pk = k; d.style.zIndex = e.z;
    const full = s => { d.style.cssText += `;width:${W}px;height:${H}px`; d.innerHTML = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;overflow:visible" aria-hidden="true">${s}</svg>`; };
    if (e.set) { const B = SETS[e.set], c = {}; for (const q of ['sky', 'sun', 'far', 'mid', 'deco', 'front']) c[q] = e.dk ? DARK(B[q]) : B[q]; if (e.dk) c.sun = '#d9785a';
      if (t === 'sky') { d.style.cssText += `;width:${W}px;height:${H}px;background:${GR} 0 0/96px,linear-gradient(180deg,${c.sky},${c.sky})`; return d; }
      if (t === 'sun') full(sheet(`M${W * .7 - 96} ${H * .3}a96 96 0 1 0 192 0a96 96 0 1 0 -192 0Z`, c.sun)); else if (t === 'front') full(sheet(ridge(W, H, [g + 4, g - 14, g + 2, g - 10, g + 6, g - 6]), c.front, { sy: -4 })); else full(B.draw(W, H, g, c)[t]); return d; }
    if (e.man) { const w = e.w, f = e.fh; d.style.cssText += `;width:${w}px;height:${f}px;margin-left:${-w / 2}px;top:${g - f + 40}px;transform-origin:50% 100%`; d.dataset.man = e.man.id;
      if (e.pe) { const u = `people/${e.pe.k}.webp`; const s = h('canvas', `position:absolute;left:0;top:0;width:${w}px;height:${f}px;will-change:transform,opacity`, d); s.dataset.sh = 1; if (e.im) { s.width = Math.round(w / 3); s.height = Math.round(f / 3); const x = s.getContext('2d'); x.drawImage(e.im, 0, 0, s.width, s.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#2a1410'; x.fillRect(0, 0, s.width, s.height); } /* 影子只要三分之一大小，放大後邊緣自然變柔 */ const i = h('img', `position:absolute;left:0;top:0;width:${w}px;height:${f}px;display:block`, d); i.src = u; i.alt = e.man.who; i.decoding = 'sync'; }
      else d.innerHTML = `<svg xmlns="${NS}" width="${w}" height="${f}" viewBox="0 0 80 100" preserveAspectRatio="none" style="overflow:visible"><g><path d="M6 100C8 74 22 66 32 62C24 54 21 44 22 32C23 16 30 8 40 8S57 16 58 32C59 44 56 54 48 62C58 66 72 74 74 100Z" fill="${PAPER}" stroke="${PAPER}" stroke-width="5" stroke-linejoin="round"/><path d="M6 100C8 74 22 66 32 62C24 54 21 44 22 32C23 16 30 8 40 8S57 16 58 32C59 44 56 54 48 62C58 66 72 74 74 100Z" fill="#8a7468"/></g></svg>`; return d; }
    const card = (x, y, w9) => `position:absolute;left:${x}px;top:${y}px;transform:translateX(-50%);white-space:nowrap;text-align:center;font-family:${FF};color:${INK};background:${GR} 0 0/96px,${PAPER};border-radius:3px;box-shadow:0 1px 1px rgba(42,20,16,.28),0 5px 9px -3px rgba(42,20,16,.45)`;
    if (e.tag) { const c = h('div', card(0, g + 18) + ';padding:7px 18px 8px;line-height:1.25', d); c.dataset.k = 'nm:' + e.tag.id; const a = h('div', `font-size:${Q.nar ? 25 : 27}px;font-weight:700;letter-spacing:.04em`, c); a.textContent = e.tag.who; const L = [str(e.tag.note), e.pe && e.pe.cap].filter(Boolean), fs = Q.nar ? 18 : 20, one = L.join('・'); /* 名牌比一個人的位子還寬：頭銜和畫像年代分兩行 */ (one.length * fs + 36 > Q.st ? L : one ? [one] : []).forEach(s => { const b = h('div', `font-size:${fs}px;color:#705a4f;font-weight:500`, c); b.textContent = s; }); if (Q.st < 200) c.style.padding = '6px 9px 7px'; if (e.out) c.style.color = '#8d7a6f'; return d; }
    if (e.sign) { d.style.transformOrigin = `${SX}px -40px`; h('div', `position:absolute;left:${SX - 46}px;top:-150px;width:2px;height:172px;background:#9c7a66`, d); h('div', `position:absolute;left:${SX + 44}px;top:-150px;width:2px;height:172px;background:#9c7a66`, d); const c = h('div', card(SX, 24) + ';padding:8px 30px 9px;font-weight:700;letter-spacing:.06em;font-size:34px;line-height:1.2', d); c.textContent = e.sign; return d; }
    if (e.prop) { d.style.cssText += ';width:100px;height:100px;margin:-50px 0 0 -50px'; d.innerHTML = `<svg xmlns="${NS}" width="100" height="100" viewBox="0 0 100 100" style="overflow:visible">${iconOf(e.prop.icon)}</svg>`; d.dataset.prop = str(e.prop.id || e.prop.icon); return d; }
    return d; }
  const put = (d, a) => { d.style.transform = `translate3d(${a.x.toFixed(2)}px,${a.y.toFixed(2)}px,0) rotate(${a.r.toFixed(3)}deg) scale(${a.s.toFixed(4)})`; d.style.opacity = a.o >= .999 ? '' : a.o.toFixed(3); d.style.visibility = a.o < .004 ? 'hidden' : ''; const s = d.__sh || (d.__sh = d.querySelector('[data-sh]')); if (s) { s.style.transform = `translate(${(5 + a.sh * 9).toFixed(1)}px,${(5 + a.sh * 8).toFixed(1)}px)`; s.style.opacity = (.34 - a.sh * .12).toFixed(3); } };
  const VK = ['x', 'y', 'r', 's', 'o', 'sh'], at = (a, b, u) => { const q = {}; for (const k of VK) q[k] = a[k] + (b[k] - a[k]) * u; return q; }, end = e => { const q = {}; for (const k of VK) q[k] = e[k]; return q; };

  SB.R.papercut = async p => { const Q = plan(p); if (![...Q.E.keys()].some(k => /^(man|sign|prop):/.test(k))) throw new Error('papercut：沒有人物（people）'); const key = 'pc' + (++uid);
    const d = h('div', `position:relative;width:${Q.W}px;height:${Q.H}px;overflow:hidden;border-radius:12px;background:#eadbc6;contain:strict`); d.className = 'artc'; d.dataset.kin = key; d.dataset.pc = key; d.dataset.live = '1'; d.dataset.minf = '18'; d.setAttribute('data-own', '1');
    await Promise.all([...Q.E.values()].filter(e => e.pe).map(e => { const i = new Image(); i.src = `people/${e.pe.k}.webp`; return i.decode ? i.decode().then(() => { e.im = i; }).catch(() => { e.pe = null; }) : 0; }));
    for (const [k, e] of Q.E) { const n = make(k, e, Q); put(n, end(e)); d.appendChild(n); } S.set(key, Q); if (S.size > 60) S.delete(S.keys().next().value); return d; };
  SB.R.paper = SB.R.papercut;

  /* ---- 厚紙卡：落下、翻面 ---- */
  SB.R.flip = async p => { const nar = narrow(), W = nar ? 560 : 760, H = nar ? 420 : 400, key = 'fl' + (++uid), d = h('div', `position:relative;width:${W}px;height:${H}px;perspective:1700px`); d.className = 'artc'; d.dataset.kin = key; d.dataset.pc = key; d.dataset.live = '1'; d.dataset.minf = '22'; const cw = W - 90, ch = H - 90;
    if (!str(p.q ?? p.front) && !str(p.a ?? p.back)) throw new Error('flip：要有 q 和 a');
    const SG = a => `linear-gradient(${a}deg,transparent,#000 14%,#000 86%,transparent)`, sh = h('div', `position:absolute;left:15px;top:15px;width:${cw + 60}px;height:${ch + 60}px;background:rgba(40,24,16,.5);-webkit-mask:${SG(90)},${SG(0)};-webkit-mask-composite:source-in;mask:${SG(90)},${SG(0)};mask-composite:intersect;will-change:transform,opacity`, d), c = h('div', `position:absolute;left:45px;top:45px;width:${cw}px;height:${ch}px;transform-style:preserve-3d;will-change:transform`, d);
    const face = (t, back) => { const f = h('div', `position:absolute;inset:0;box-sizing:border-box;padding:26px 34px;border-radius:12px;display:flex;align-items:center;justify-content:center;text-align:center;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:linear-gradient(${back ? 'rgba(251,239,217,.5),rgba(251,239,217,.5)' : 'rgba(253,250,243,.5),rgba(253,250,243,.5)'}),${GR} 0 0/72px,${back ? '#fbefd9' : PAPER};box-shadow:inset 0 0 0 1px rgba(120,90,60,.16),inset 0 2px 0 #fff,inset 0 -5px 0 rgba(150,120,86,.22);font-family:${FF};font-weight:700;line-height:1.45;white-space:pre-line;color:${INK};${back ? 'transform:rotateY(180deg)' : ''}`, c), n = str(t).length; const s = h('div', `font-size:${n > 34 ? 30 : n > 18 ? 36 : 44}px;text-wrap:balance`, f); s.textContent = str(t); return f; };
    face(p.q ?? p.front, 0); face(p.a ?? p.back, 1); const st = { x: 0, y: 0, z: 0, r: 0, f: p.open ? 180 : 0 }; S.set(key, { flip: 1, sh, c, st }); fput(d, st); return d; };
  const fput = (d, a) => { const c = d.lastChild, s = d.firstChild, lift = a.y < 0 ? -a.y / 420 : 0, tu = Math.sin(a.f * Math.PI / 180), up = Math.min(1, lift + Math.abs(tu) * .5); c.style.transform = `translate3d(0,${a.y.toFixed(1)}px,${(Math.abs(tu) * 90).toFixed(1)}px) rotateZ(${a.r.toFixed(2)}deg) rotateX(${(lift * 26).toFixed(2)}deg) rotateY(${a.f.toFixed(2)}deg)`; s.style.transform = `translate(${(4 + lift * 20).toFixed(1)}px,${(8 + up * 34).toFixed(1)}px) scale(${(.97 * Math.max(.14, Math.abs(Math.cos(a.f * Math.PI / 180)))).toFixed(3)},${(.92 + up * .05).toFixed(3)})`; s.style.opacity = (.62 - up * .4).toFixed(3); };

  { const c = document.createElement('style'); c.textContent = '[data-pcgo]{opacity:1!important;visibility:visible!important;transform:none!important;animation:none!important}'; document.head.appendChild(c); }
  const go = (n, P, T, f) => SB.tweens.push({ t0: SB.time, dur: T, ez: t => t, fn: t => { if (n.isConnected && P.node === n) f(t * T, t >= 1); } });
  const prev = SB.onPanel; SB.onPanel = (P, s, id) => {
    const n = P.node; if (!n || !n.dataset || !n.dataset.pc) return prev && prev(P, s, id); if (n.__pc) return; n.__pc = 1; const L = LAST.get(id), on = L && L.P === P && SB.time >= L.t && L.n !== n && L.kind === n.dataset.pc.slice(0, 2);
    if (on) { [...P.inner.children].forEach(c => { if (c !== n) c.remove(); }); n.setAttribute('data-pcgo', ''); n.style.opacity = ''; }
    if (n.dataset.pc[0] === 'f') { const q = S.get(n.dataset.pc), to = +/180/.test(n.lastChild.style.transform) ? 180 : 0, a = on ? { ...L.now } : { y: -430, r: -7, f: 0 }, b = { y: 0, r: 0, f: to }, now = { ...a }; LAST.set(id, { P, n, now, t: SB.time, kind: 'fl' }); const T = on ? 1.15 : 1.35, two = !on && to; fput(n, a);
      go(n, P, two ? T + 1.2 : T, t => { const u = on ? ease(Math.min(1, t / T)) : soft(Math.min(1, t / T)); now.y = a.y + (b.y - a.y) * u; now.r = a.r + (b.r - a.r) * u; now.f = two ? 180 * ease(Math.max(0, Math.min(1, (t - T) / 1.2))) : a.f + (b.f - a.f) * u; fput(n, now); }); return; }
    const Q = S.get(n.dataset.pc); if (!Q) return; const now = new Map(), J = [], els = new Map([...n.children].map(e => [e.dataset.pk, e])), old = on && L.W === Q.W ? L.now : null, sw = old && [...Q.E.keys()].some(k => /^sky:/.test(k) && !old.has(k));
    for (const [k, e] of Q.E) { const b = end(e), o = old && old.get(k), a = o ? { ...o.v } : { ...b, ...e.from }, t0 = o ? 0 : old ? (/^(man|tag)/.test(k) ? .25 : /^sign/.test(k) ? .5 : e.at || 0) : (e.at || 0) + (/^(man|tag)/.test(k) ? (e.z % 10) * .18 : 0); if (o && k[0] === 't' && VK.every(z => Math.abs(a[z] - b[z]) < .01)) { now.set(k, { v: b, e }); continue; }
      if (old && !o && /^front/.test(k)) a.y = 0; /* 換景時新的地面先墊在下面，不會露出後面的人 */ J.push({ d: els.get(k), man: /^man/.test(k), a, b, t0, len: o ? 1.4 : 1.25, ez: o ? ease : soft, v: now.set(k, { v: { ...a }, e }).get(k) }); put(els.get(k), a); }
    if (old) for (const [k, o] of old) if (!Q.E.has(k)) { const d = make(k, o.e, Q); n.appendChild(d); const b = { ...end(o.e), ...o.e.to }; put(d, o.v); J.push({ d, man: /^man/.test(k), a: { ...o.v }, b, t0: 0, len: /^sky/.test(k) ? .9 : 1, ez: ease, dead: 1 }); }
    LAST.set(id, { P, n, now, t: SB.time, W: Q.W, kind: 'pc' }); const T = Math.max(.05, ...J.map(j => j.t0 + j.len));
    go(n, P, T, (t, fin) => { for (const j of J) { if (j.off) continue; const u = Math.max(0, Math.min(1, (t - j.t0) / j.len)); if (u === 0 && t > 0) continue; const v = at(j.a, j.b, j.ez(u)); if (j.man && j.b.o < j.a.o) v.o = u < 1 ? j.a.o : 0; /* 人是沉到地面後面去，不是變透明 */ put(j.d, v); if (j.v) j.v.v = v; if (u >= 1) { j.off = 1; if (j.dead) j.d.remove(); } } if (fin) n.querySelectorAll('[data-pk]').forEach(e => { e.style.willChange = 'auto'; }); }); };
  if (SB.pname) { SB.pname('papercut', ['set', 'people', 'props', 'hl', 'dusk', 'mood', 'sign', 'place', 'scene']); SB.pname('flip', ['q', 'a', 'open', 'front', 'back']); }
})();
