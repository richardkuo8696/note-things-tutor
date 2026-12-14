/* Kinema — 地球科學與天文元件包：地球內部、大氣分層、板塊邊界、月相、四季、太陽系、克卜勒定律、恆星演化 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('earth', { name: '地球科學', keys: ['地科', '地球科學', '地球', '地殼', '地函', '地核', '岩石圈', '軟流圈', '板塊', '隱沒', '張裂', '轉形斷層', '地震', '火山', '中洋脊', '海溝', '大氣', '對流層', '平流層', '臭氧', '溫度垂直', '岩石循環', '水循環', '風化', '侵蝕', '氣候', '季風', '鋒面', 'earth science', 'crust', 'mantle', 'core', 'plate tectonics', 'subduction', 'atmosphere', 'troposphere', 'stratosphere', 'earthquake', 'volcano'],
    tip: '地球內部用 earthlayers，大氣分層用 atmosphere，板塊用 plates（給邊界類型），循環類（岩石、水）用通用 cycle。' });
  K.defPack('astro', { name: '天文', keys: ['天文', '月相', '月亮', '盈虧', '朔', '望', '上弦', '下弦', '四季', '季節', '地軸', '傾斜', '夏至', '冬至', '春分', '秋分', '太陽系', '行星', '軌道', '克卜勒', '橢圓軌道', '恆星', '赫羅圖', '紅巨星', '白矮星', '超新星', '黑洞', '日食', '月食', '潮汐', '星系', 'astronomy', 'moon phase', 'season', 'solar system', 'planet', 'orbit', 'kepler', 'star', 'eclipse', 'tide', 'galaxy', 'hr diagram'],
    tip: '月相用 moonphase，四季用 seasons，太陽系用 solarsystem，克卜勒第二定律用 kepler，恆星一生用 stellar（會動的都可用 run）。' });

  /* ---------- earthlayers ---------- */
  D_('earthlayers', {
    subject: 'earth', doc: '地球內部剖面：地殼、地函、外核、內核（比例照真實厚度），深度、狀態（固／液）、溫度由程式標好；waves:true 加 P 波、S 波與陰影區',
    props: { waves: 'true＝畫地震波路徑與陰影區', detail: 'true＝加岩石圈、軟流圈' },
    keys: "'地殼'、'地函'、'外核'、'內核'",
    build(n, D, s) {
      const S = D.S, R = S * 7, k = R / 6371, L = [['地殼', 6371, 'gold', '固態，厚 5–70 km'], ['地函', 6336, 'red', '固態（可緩慢流動），到 2900 km'], ['外核', 3480, 'yellow', '液態鐵鎳，2900–5150 km'], ['內核', 1220, 'gold', '固態鐵鎳，約 5000°C 以上']];
      L.forEach(([nm, r, c], i) => { D.key(nm); D.circle(0, 0, r * k, { c: i ? c : 'ink', lw: i ? 1.4 : 2.4, f: c, fa: [0.25, 0.22, 0.3, 0.55][i] }); D.key(null); });
      D.stage(); const items = L.map(([nm, r, c, d], i) => ({ text: nm + '：' + d, x: 0, y: -(i < 3 ? (r + (L[i + 1] ? L[i + 1][1] : 0)) / 2 : 0) * k, c: c === 'yellow' ? 'gold' : c, side: 'R' }));
      items.forEach(q => { D.dot(q.x, q.y, S * 0.1, 'ink'); }); items[0].y = -R + S * 0.05;
      pk.leaderLabels(D, items, -1e4, R + S * 0.6, { size: 0.78 });
      if (s.detail) { D.text('岩石圈（地殼＋上部地函，約 100 km）', -R - S * 0.4, -S * 1.2, { size: 0.68, ax: 1, c: 'grey' }); D.text('軟流圈（100–350 km，部分熔融）', -R - S * 0.4, 0, { size: 0.68, ax: 1, c: 'grey' }); }
      if (s.waves) { D.stage(); const src = [0, -R]; for (let a = -1.1; a <= 1.1; a += 0.37) { const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20, ang = -Math.PI / 2 + a * 1.25 * t * 2, rr = R * (1 - 0.45 * Math.sin(Math.PI * t) * (Math.abs(a) > 0.6 ? 0.5 : 0.9)); pts.push([rr * Math.cos(ang) * (1 - 0.0) , rr * Math.sin(ang)]); } void src; }
        [103, 142].forEach(d => [-1, 1].forEach(sg => { const a = -Math.PI / 2 + sg * d * Math.PI / 180; D.line(0, 0, R * 1.05 * Math.cos(a), R * 1.05 * Math.sin(a), { c: 'grey', lw: 1, dash: [3, 4] }); }));
        const sh = []; for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + (103 + 39 * i / 20) * Math.PI / 180; sh.push([R * Math.cos(a), R * Math.sin(a)]); } D.poly(sh, false, { c: 'purple', lw: 5, op: 0.6 }); D.text('P 波陰影區 103°–142°', R * Math.cos(-Math.PI / 2 + 2.15) + S * 0.4, R * Math.sin(-Math.PI / 2 + 2.15) + S * 0.4, { size: 0.68, ax: 0, ay: 0, c: 'purple' });
        D.dot(0, -R, S * 0.22, 'red'); D.text('震源', 0, -R - S * 0.35, { size: 0.72, ay: 1, c: 'red' }); D.foot('S 波（橫波）無法通過液態外核 → 103° 以外收不到 S 波，證明外核是液體', { size: 0.72, c: 'grey', gap: 0.7 }); }
    }
  });

  /* ---------- atmosphere ---------- */
  D_('atmosphere', {
    subject: 'earth', doc: '大氣分層：對流層、平流層、中氣層、增溫層，溫度隨高度的曲線（依標準大氣）、臭氧層、各層特徵由程式畫好',
    props: { features: 'false＝不列特徵' },
    keys: "'對流層'、'平流層'、'中氣層'、'增溫層'、'臭氧層'",
    build(n, D, s) {
      const S = D.S, H = S * 11, W = S * 9, Z = 120, Y = z => -Math.sqrt(z / Z) * H, T0 = -100, T1 = 60, X = t => (t - T0) / (T1 - T0) * W;
      const Ls = [['對流層', 0, 12, 'blue', '天氣現象、溫度隨高度下降（約 6.5°C/km）'], ['平流層', 12, 50, 'teal', '臭氧吸收紫外線、溫度上升、氣流平穩（飛機巡航）'], ['中氣層', 50, 85, 'purple', '溫度再下降，最冷約 −90°C，流星燃燒'], ['增溫層', 85, 120, 'red', '溫度極高、極光、電離層']];
      Ls.forEach(([nm, a, b, c], i) => { D.key(nm); D.rect(0, Y(b), W, Y(a) - Y(b), 0, { c: null, f: c, fa: 0.1 + (i % 2) * 0.05 }); D.line(0, Y(b), W, Y(b), { c: 'grey', lw: 1, dash: [4, 4] }); D.key(null); });
      D.arrow(0, 0, 0, -H - S * 0.6, { c: 'ink', lw: 1.6, head: 8 }); D.arrow(0, 0, W + S * 0.6, 0, { c: 'ink', lw: 1.6, head: 8 }); D.text('高度 km', 0, -H - S * 0.8, { size: 0.7, ay: 1 }); D.text('溫度 °C', W / 2, S * 1.2, { size: 0.7, ay: 0 });
      [0, 12, 50, 85, 120].forEach(z => D.text(String(z), -S * 0.3, Y(z), { size: 0.62, ax: 1, c: 'grey' })); [-80, -40, 0, 40].forEach(t => D.text(String(t), X(t), S * 0.35, { size: 0.62, ay: 0, c: 'grey' }));
      D.key('臭氧層'); D.rect(0, Y(35), W, Y(15) - Y(35), 0, { c: null, f: 'green', fa: 0.12 }); D.text('臭氧層', W - S * 0.3, Y(25), { size: 0.66, ax: 1, c: 'green' }); D.key(null);
      D.stage(); const prof = [[0, 15], [3, -4.5], [6, -24], [9, -43], [12, -56], [20, -56], [30, -46], [40, -22], [50, -2], [60, -27], [70, -55], [85, -90], [100, -70], [110, -20], [120, 50]]; D.curve(prof.map(([z, t]) => [X(t), Y(z)]), { c: 'red', lw: 3 });
      D.stage(); { const F = s.features !== false, bl = Ls.slice().reverse().map(([nm, a, b, c, d]) => { const h1 = D.measure(nm, { size: 0.85, weight: 700 })[1], h2 = F ? D.measure(d, { size: 0.64, maxW: S * 11 })[1] : 0; return { nm, c, d, h1, h: h1 + h2 + S * 0.1, y: (Y(a) + Y(b)) / 2 }; });
        for (let k = 1; k < bl.length; k++) bl[k].y = Math.max(bl[k].y, bl[k - 1].y + (bl[k - 1].h + bl[k].h) / 2 + S * 0.3); const over = bl[bl.length - 1].y + bl[bl.length - 1].h / 2 + S * 0.2; if (over > 0) bl.forEach(q => q.y -= over);
        bl.forEach(q => { const top = q.y - q.h / 2; D.text(q.nm, W + S * 0.5, top, { size: 0.85, ax: 0, ay: 0, weight: 700, c: q.c }); if (F) D.text(q.d, W + S * 0.5, top + q.h1 + S * 0.1, { size: 0.64, ax: 0, ay: 0, c: 'grey', maxW: S * 11 }); }); }
    }
  });

  /* ---------- plates ---------- */
  D_('plates', {
    subject: 'earth', doc: '板塊邊界剖面：張裂（中洋脊）、聚合（海洋隱沒到大陸下、形成海溝與火山）、錯動（轉形斷層，俯視），箭頭、地函對流、地名特徵由程式畫',
    props: { kind: "'divergent' 張裂｜'convergent' 聚合（預設）｜'continental' 陸陸碰撞｜'transform' 錯動", examples: 'true（預設）＝附上實例' },
    keys: "'plateA'、'plateB'、'magma'",
    build(n, D, s) {
      const S = D.S, kind = String(s.kind || 'convergent'), W = S * 18, ex = s.examples !== false;
      const ar = (x, y, d, c) => D.arrow(x - d * S * 0.9, y, x + d * S * 0.9, y, { c: c || 'red', lw: 3, head: 10 });
      if (kind === 'transform') { D.key('plateA'); D.rect(0, -S * 4, W / 2, S * 4, 0, { c: 'ink', lw: 2, f: 'gold', fa: 0.25 }); D.rect(W / 2, -S * 4, W / 2, S * 4, 0, { c: 'ink', lw: 2, f: 'gold', fa: 0.25 }); D.key(null); D.key('plateB'); D.rect(0, 0, W / 2, S * 4, 0, { c: 'ink', lw: 2, f: 'teal', fa: 0.25 }); D.rect(W / 2, 0, W / 2, S * 4, 0, { c: 'ink', lw: 2, f: 'teal', fa: 0.25 }); D.key(null); D.line(0, 0, W, 0, { c: 'red', lw: 3 });
        D.stage(); ar(W * 0.3, -S * 2, 1); ar(W * 0.7, S * 2, -1); D.text('轉形斷層：兩板塊水平錯動，不生成也不消滅地殼，常有淺源地震', W / 2, S * 4.6, { size: 0.75, ay: 0 }); if (ex) D.foot('例：美國聖安德烈斯斷層', { size: 0.72, c: 'grey' }); return; }
      const sea = -S * 0.8; D.rect(0, sea, W, -sea, 0, { c: null, f: 'blue', fa: 0.15 });
      if (kind === 'divergent') { D.key('plateA'); D.poly([[0, 0], [W / 2 - S * 0.5, -S * 0.3], [W / 2 - S * 0.4, S * 1.6], [0, S * 2.2]], true, { c: 'ink', lw: 2, f: 'teal', fa: 0.3 }); D.key(null); D.key('plateB'); D.poly([[W, 0], [W / 2 + S * 0.5, -S * 0.3], [W / 2 + S * 0.4, S * 1.6], [W, S * 2.2]], true, { c: 'ink', lw: 2, f: 'teal', fa: 0.3 }); D.key(null);
        D.key('magma'); D.poly([[W / 2 - S * 0.5, -S * 0.3], [W / 2, -S * 0.6], [W / 2 + S * 0.5, -S * 0.3], [W / 2 + S * 2, S * 5], [W / 2 - S * 2, S * 5]], true, { c: 'red', lw: 1.6, f: 'red', fa: 0.3 }); D.key(null); [[-1, W / 2 - S * 4.5], [1, W / 2 + S * 4.5]].forEach(([d, x]) => { D.curve([[W / 2, S * 4.6], [x, S * 3.6], [x + d * S * 2, S * 3.2]], { c: 'red', lw: 1.6, dash: [5, 4] }); });
        D.stage(); ar(W * 0.25, S * 1, -1); ar(W * 0.75, S * 1, 1); D.label('中洋脊', W / 2, -S * 0.6, { size: 0.82, c: 'red', dirs: [[0, -1]] }); D.text('地函對流上升，岩漿冷卻生成新的海洋地殼', W / 2, S * 5.5, { size: 0.75, ay: 0 }); if (ex) D.foot('例：大西洋中洋脊、東非大裂谷（陸上）', { size: 0.72, c: 'grey' }); return; }
      if (kind === 'continental') { D.key('plateA'); D.poly([[0, 0], [W / 2, 0], [W / 2 + S * 1.2, -S * 3.5], [W / 2 + S * 2.5, 0], [W / 2 + S * 1.5, S * 3], [0, S * 2.4]], true, { c: 'ink', lw: 2, f: 'gold', fa: 0.3 }); D.key(null); D.key('plateB'); D.poly([[W, 0], [W / 2 + S * 2.5, 0], [W / 2 + S * 1.5, S * 3], [W / 2 + S * 3.5, S * 3.6], [W, S * 2.4]], true, { c: 'ink', lw: 2, f: 'teal', fa: 0.3 }); D.key(null);
        D.stage(); ar(W * 0.2, S * 1.2, 1); ar(W * 0.85, S * 1.2, -1); D.label('高山（褶皺隆起）', W / 2 + S * 1.2, -S * 3.5, { size: 0.82, c: 'red', dirs: [[0, -1]] }); D.text('陸地板塊密度相近，都不易隱沒，互相擠壓隆起成高山', W / 2, S * 4.4, { size: 0.75, ay: 0 }); if (ex) D.foot('例：喜馬拉雅山（印度板塊撞歐亞板塊）', { size: 0.72, c: 'grey' }); return; }
      /* 海洋隱沒到大陸下 */
      D.key('plateA'); D.poly([[0, 0], [W * 0.55, 0], [W * 0.78, S * 5.5], [W * 0.7, S * 6], [W * 0.5, S * 1.5], [0, S * 1.5]], true, { c: 'ink', lw: 2, f: 'teal', fa: 0.3 }); D.key(null);
      D.key('plateB'); D.poly([[W * 0.58, sea], [W * 0.68, -S * 2.6], [W * 0.75, -S * 1.5], [W, -S * 1.4], [W, S * 2.6], [W * 0.75, S * 2.6]], true, { c: 'ink', lw: 2, f: 'gold', fa: 0.3 }); D.key(null);
      D.key('magma'); D.poly([[W * 0.7, S * 4.4], [W * 0.68, S * 1], [W * 0.685, -S * 2.6], [W * 0.66, S * 1]], true, { c: 'red', lw: 1.6, f: 'red', fa: 0.4 }); D.key(null);
      D.stage(); ar(W * 0.25, S * 0.75, 1); ar(W * 0.9, S * 0.6, -1); D.label('海溝', W * 0.56, S * 0.1, { size: 0.8, c: 'blue', dirs: [[-1, -1], [0, -1]] }); D.label('火山', W * 0.685, -S * 2.6, { size: 0.8, c: 'red', dirs: [[0, -1]] }); D.text('海洋板塊', W * 0.2, S * 2.2, { size: 0.75, ay: 0, c: 'teal' }); D.text('大陸板塊', W * 0.88, -S * 2.2, { size: 0.75, ay: 1, c: 'gold' });
      D.text('密度大的海洋板塊隱沒到大陸板塊下方 → 海溝、火山弧、深源地震', W / 2, S * 6.6, { size: 0.75, ay: 0 }); if (ex) D.foot('例：日本、安地斯山脈、台灣東部（菲律賓海板塊）', { size: 0.72, c: 'grey' });
    }
  });

  /* ---------- moonphase ---------- */
  D_('moonphase', {
    subject: 'astro', doc: '月相：太陽光從右邊照來，月球繞地球 8 個位置（一半被照亮），外圈畫出從地球看到的樣子與名稱（新月、上弦、滿月、下弦…）。會動：{run:id} 月球繞一圈，右下角顯示當下月相',
    props: { highlight: "強調某個月相 '上弦月'", view: 'false＝不畫外圈的地球視角' },
    keys: "月相名稱，例 '滿月'",
    build(n, D, s) {
      const S = D.S, R = S * 5.2, r = S * 0.7, NM = ['新月（朔）', '眉月', '上弦月', '盈凸月', '滿月（望）', '虧凸月', '下弦月', '殘月'];
      [-2, 0, 2].forEach(k => D.arrow(R + S * 9, k * S, R + S * 6.6, k * S, { c: 'gold', lw: 2.2, head: 9 })); D.text('陽光', R + S * 7.8, -S * 2.5, { size: 0.75, ay: 1, c: 'gold' });
      D.circle(0, 0, R, { c: 'grey', lw: 1, dash: [4, 4] }); D.circle(0, 0, S * 1.2, { c: 'blue', lw: 2, f: 'blue', fa: 0.35 }); D.text('地球', 0, 0, { size: 0.7, solo: true });
      n.mp = { R, r, NM };
      D.stage(); NM.forEach((nm, i) => { const a = i / 8 * 2 * Math.PI, x = R * Math.cos(a), y = -R * Math.sin(a), on = s.highlight && String(s.highlight).replace(/（.*）/, '') === nm.replace(/（.*）/, '');
        D.key(nm.replace(/（.*）/, '')); D.circle(x, y, r, { c: on ? 'red' : 'ink', lw: on ? 2.4 : 1.4, f: 'ink', fa: 0.55 }); const pts = []; for (let k = 0; k <= 16; k++) { const t = -Math.PI / 2 + k / 16 * Math.PI; pts.push([x + r * Math.cos(t), y + r * Math.sin(t)]); } D.poly(pts, true, { c: null, f: 'yellow', fa: 0.95 }); D.key(null);
        if (s.view !== false) { const vx = (R + S * 2.4) * Math.cos(a), vy = -(R + S * 2.4) * Math.sin(a), ph = i / 8; n.mp.v = n.mp.v || []; moonIcon(D, vx, vy, r * 0.95, ph, on); D.label(nm, vx, vy, { size: 0.68, c: on ? 'red' : 'ink', weight: on ? 700 : 400, dirs: [[Math.cos(a), -Math.sin(a)], [Math.cos(a + 0.5), -Math.sin(a + 0.5)], [Math.cos(a - 0.5), -Math.sin(a - 0.5)]], r: r * 0.95 + S * 0.15 }); } });
      D.foot('內圈：從太空看（永遠一半亮）；外圈：從地球看到的樣子（北半球）', { size: 0.72, c: 'grey', gap: 0.6 });
    },
    live(n, pen, t) { const F = n.mp; if (!F || !t) return; const ctx = pen.ctx, a = t * 0.6, x = F.R * Math.cos(a), y = -F.R * Math.sin(a); ctx.strokeStyle = pen.col('red'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, F.r * 1.25, 0, 6.283); ctx.stroke(); }
  });
  /* 從地球看到的月亮：ph 0 新月 → 0.5 滿月；北半球右邊先亮 */
  function moonIcon(D, x, y, r, ph, on) {
    D.circle(x, y, r, { c: on ? 'red' : 'grey', lw: on ? 2.2 : 1, f: 'ink', fa: 0.6 });
    const k = Math.cos(ph * 2 * Math.PI), pts = [], right = ph <= 0.5;
    for (let i = 0; i <= 20; i++) { const t = -Math.PI / 2 + i / 20 * Math.PI; pts.push([x + (right ? 1 : -1) * r * Math.cos(t), y + r * Math.sin(t)]); }
    for (let i = 20; i >= 0; i--) { const t = -Math.PI / 2 + i / 20 * Math.PI; pts.push([x + (right ? 1 : -1) * r * Math.cos(t) * k, y + r * Math.sin(t)]); }
    if (ph > 0.01 && ph < 0.99) D.poly(pts, true, { c: null, f: 'yellow', fa: 0.95 });
  }

  /* ---------- seasons ---------- */
  D_('seasons', {
    subject: 'astro', doc: '四季成因：地球繞太陽公轉時地軸傾斜 23.5° 且方向不變，四個位置標夏至、秋分、冬至、春分，北半球受陽光直射的緯度與晝夜長短由程式標出',
    props: { focus: "'summer'｜'winter'（另畫一張放大的光照圖）", hemisphere: "'north'（預設）｜'south'" },
    keys: "'夏至'、'秋分'、'冬至'、'春分'",
    build(n, D, s) {
      const S = D.S, Rx = S * 8, Ry = S * 3.2, r = S * 1.1, tilt = 23.5 * Math.PI / 180, south = s.hemisphere === 'south';
      D.circle(0, 0, S * 1.5, { c: 'gold', lw: 2, f: 'yellow', fa: 0.8 }); D.text('太陽', 0, 0, { size: 0.75, solo: true, weight: 700 }); D.ellipse(0, 0, Rx, Ry, { c: 'grey', lw: 1, dash: [5, 4] });
      const P = [[Rx, 0, '冬至', '12/22', '直射南回歸線 23.5°S'], [0, Ry, '春分', '3/21', '直射赤道、晝夜等長'], [-Rx, 0, '夏至', '6/21', '直射北回歸線 23.5°N'], [0, -Ry, '秋分', '9/23', '直射赤道、晝夜等長']];
      D.stage(); P.forEach(([x, y, nm, dt, note]) => { const nmS = south ? { 冬至: '夏至', 夏至: '冬至', 春分: '秋分', 秋分: '春分' }[nm] : nm; D.key(nm); D.circle(x, y, r, { c: 'blue', lw: 1.6, f: 'blue', fa: 0.3 });
        const ua = Math.atan2(-y, -x), sh = []; for (let k = 0; k <= 16; k++) { const t = ua + Math.PI / 2 + k / 16 * Math.PI; sh.push([x + r * Math.cos(t), y + r * Math.sin(t)]); } D.poly(sh, true, { c: null, f: 'ink', fa: 0.45 });
        const dx = Math.sin(tilt) * r * 1.6, dy = Math.cos(tilt) * r * 1.6; D.line(x - dx, y + dy, x + dx, y - dy, { c: 'ink', lw: 1.8 }); D.text('N', x + dx * 1.2, y - dy * 1.2, { size: 0.55, c: 'ink', bg: true }); D.key(null);
        const up = y < 0, ty = up ? y - r * 2.1 - S * 0.3 : y + r * 1.75 + S * 0.2; D.text(nmS + '（' + dt + '）', x, ty, { size: 0.82, weight: 700, ay: up ? 1 : 0, bg: true, c: nmS === '夏至' ? 'red' : nmS === '冬至' ? 'blue' : 'green' }); const h = D.measure('夏', { size: 0.82 })[1]; D.text(note, x, ty + (up ? -h - S * 0.15 : h + S * 0.15), { size: 0.64, ay: up ? 1 : 0, c: 'grey', bg: true }); });
      D.foot('季節來自地軸傾斜 23.5°（不是離太陽遠近）：陽光直射角度大、白天長 → 熱', { size: 0.75, c: 'ink', gap: 0.8 });
    }
  });

  /* ---------- solarsystem ---------- */
  const PL = [['水星', 0.39, 0.38, 'grey', 0.24], ['金星', 0.72, 0.95, 'gold', 0.62], ['地球', 1, 1, 'blue', 1], ['火星', 1.52, 0.53, 'red', 1.88], ['木星', 5.2, 11.2, 'gold', 11.9], ['土星', 9.54, 9.45, 'yellow', 29.5], ['天王星', 19.2, 4, 'teal', 84], ['海王星', 30.1, 3.9, 'blue', 165]];
  D_('solarsystem', {
    subject: 'astro', doc: '太陽系：八大行星依序排列，大小與距離用壓縮比例（程式自動調整，標出實際距離 AU 與公轉週期）；orbits:true 畫成軌道俯視圖，會動',
    props: { orbits: 'true＝軌道俯視圖（會動）', only: "只畫前幾個 'inner'（內行星）", info: 'false＝不標數據' },
    keys: '行星名稱',
    build(n, D, s) {
      const S = D.S, list = s.only === 'inner' ? PL.slice(0, 4) : PL;
      if (s.orbits) { const R = d => S * (1.6 + Math.sqrt(d) * (s.only === 'inner' ? 4.2 : 1.55)); D.circle(0, 0, S * 0.8, { c: 'gold', lw: 1.6, f: 'yellow', fa: 0.9 }); list.forEach(([nm, d, sz, c]) => { D.circle(0, 0, R(d), { c: 'grey', lw: 0.8, op: 0.6 }); }); n.ss = { list, R };
        D.stage(); list.forEach(([nm, d, sz, c], i) => { const a = -0.6 - i * 0.7, x = R(d) * Math.cos(a), y = R(d) * Math.sin(a); D.key(nm); D.circle(x, y, S * (0.18 + Math.sqrt(sz) * 0.09), { c, lw: 1.2, f: c, fa: 0.8 }); D.key(null); D.label(nm, x, y, { size: 0.68, c: 'ink' }); }); return; }
      D.circle(-S * 3, 0, S * 3.2, { c: 'gold', lw: 1.6, f: 'yellow', fa: 0.85 }); D.text('太陽', -S * 2.0, 0, { size: 0.85, weight: 700, solo: true });
      let x = S * 1.4; list.forEach(([nm, d, sz, c, T], i) => { const r = S * (0.22 + Math.sqrt(sz) * 0.36); x += r; D.key(nm); D.circle(x, 0, r, { c, lw: 1.4, f: c, fa: 0.75 }); if (nm === '土星') D.ellipse(x, 0, r * 1.8, r * 0.45, { c: 'gold', lw: 2 }); D.key(null); D.text(nm, x, (i % 2 ? 1 : -1) * (S * 2.4) , { size: 0.72, weight: 700, ay: i % 2 ? 0 : 1 }); if (s.info !== false) D.text(d + ' AU・' + (T < 2 ? fmt(T * 365, 0) + ' 天' : fmt(T, 1) + ' 年'), x, (i % 2 ? 1 : -1) * (S * 3.4), { size: 0.58, ay: i % 2 ? 0 : 1, c: 'grey' }); x += r; const nr = list[i + 1] ? S * (0.22 + Math.sqrt(list[i + 1][2]) * 0.36) : 0; x += Math.max(S * 0.7, S * 3.4 - r - nr); });
      D.foot('大小、距離都不是真實比例（太陽系實際上非常空曠）；AU = 日地平均距離', { size: 0.7, c: 'grey', gap: 0.8 });
    },
    live(n, pen, t) { const F = n.ss; if (!F || !t) return; const ctx = pen.ctx, S = n.R.S; F.list.forEach(([nm, d, sz, c, T], i) => { const a = -0.6 - i * 0.7 - t * 2 / Math.sqrt(T) * 0.6, R = F.R(d); ctx.fillStyle = pen.col(c); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(R * Math.cos(a), R * Math.sin(a), S * (0.18 + Math.sqrt(sz) * 0.09) * 1.15, 0, 6.283); ctx.fill(); }); ctx.globalAlpha = 1; }
  });

  /* ---------- kepler ---------- */
  D_('kepler', {
    subject: 'astro', doc: '克卜勒定律：橢圓軌道（太陽在焦點）、相同時間掃過相同面積（近日點快、遠日點慢），位置用克卜勒方程式算。會動：{run:id} 行星依真實速度變化繞行',
    props: { e: '離心率 0–0.9（預設 0.6）', sectors: '畫幾塊等時間面積（預設 2）' },
    keys: "'orbit'、'sun'、'sector'",
    build(n, D, s) {
      const S = D.S, e = pk.clamp(num(s.e, 0.6), 0, 0.9), a = S * 7, b = a * Math.sqrt(1 - e * e), c = a * e, pos = M => { let E = M; for (let i = 0; i < 30; i++) E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return [a * Math.cos(E) + 0, -b * Math.sin(E)]; };
      n.kp = { pos };
      D.key('orbit'); D.ellipse(0, 0, a, b, { c: 'grey', lw: 1.6 }); D.key(null); D.key('sun'); D.circle(c, 0, S * 0.6, { c: 'gold', lw: 1.6, f: 'yellow', fa: 0.9 }); D.key(null); D.dot(-c, 0, S * 0.08, 'grey');
      D.stage(); const NS = Math.max(1, Math.min(3, num(s.sectors, 2))), dM = 2 * Math.PI / 12; [0, Math.PI - dM / 2, Math.PI / 2].slice(0, NS).forEach((M0, i) => { const pts = [[c, 0]]; for (let k = 0; k <= 16; k++) pts.push(pos(M0 - (i === 0 ? dM / 2 : 0) + dM * k / 16)); D.key('sector'); D.poly(pts, true, { c: pk.col(i), lw: 1.4, f: pk.col(i), fa: 0.35 }); D.key(null); });
      D.stage(); D.label('近日點：走得快', a, 0, { size: 0.75, c: 'red', dirs: [[1, 0], [1, -1]] }); D.label('遠日點：走得慢', -a, 0, { size: 0.75, c: 'blue', dirs: [[-1, 0], [-1, -1]] }); D.label('太陽（焦點）', c, 0, { size: 0.72, c: 'gold', dirs: [[0, 1], [0, -1]], r: S * 0.8 });
      D.foot('第一定律：軌道是橢圓，太陽在焦點　第二定律：相同時間掃過的面積相同　第三定律：T² ∝ a³', { size: 0.7, c: 'ink', gap: 0.7 });
    },
    live(n, pen, t) { const F = n.kp; if (!F || !t) return; const p = F.pos(t * 0.8), ctx = pen.ctx; ctx.fillStyle = pen.col('blue'); ctx.beginPath(); ctx.arc(p[0], p[1], n.R.S * 0.4, 0, 6.283); ctx.fill(); }
  });

  /* ---------- stellar ---------- */
  D_('stellar', {
    subject: 'astro', doc: '恆星的一生：依初始質量分兩條路線（類太陽：紅巨星→行星狀星雲→白矮星；大質量：紅超巨星→超新星→中子星或黑洞），大小顏色由程式畫；hr:true 改畫赫羅圖（主序帶、巨星、白矮星區）',
    props: { hr: 'true＝赫羅圖', mark: "赫羅圖上要標的星 [{name:'太陽', T:5800, L:1}]" },
    keys: "'low'、'high'、各階段名稱",
    build(n, D, s) {
      const S = D.S;
      if (s.hr) { const W = S * 15, H = S * 10, X = T => (Math.log10(40000) - Math.log10(T)) / (Math.log10(40000) - Math.log10(2500)) * W, Y = L => -(Math.log10(L) + 5) / 11 * H;
        D.arrow(0, 0, W + S * 0.6, 0, { c: 'ink', lw: 1.6, head: 8 }); D.arrow(0, 0, 0, -H - S * 0.6, { c: 'ink', lw: 1.6, head: 8 }); D.text('表面溫度（K，左熱右冷）', W / 2, S * 1.2, { size: 0.72, ay: 0 }); D.text('光度（太陽 = 1）', 0, -H - S * 0.8, { size: 0.72, ay: 1 });
        [30000, 10000, 6000, 3000].forEach(T => D.text(String(T), X(T), S * 0.3, { size: 0.6, ay: 0, c: 'grey' })); [1e-4, 1e-2, 1, 1e2, 1e4, 1e6].forEach(L => D.text(L >= 1 ? String(L) : L === 1e-2 ? '0.01' : '0.0001', -S * 0.3, Y(L), { size: 0.6, ax: 1, c: 'grey' }));
        D.stage(); const ms = []; for (let i = 0; i <= 20; i++) { const T = 35000 * Math.pow(3000 / 35000, i / 20); ms.push([X(T), Y(Math.pow(T / 5800, 6.5))]); } D.poly(ms, false, { c: 'blue', lw: 14, op: 0.25 }); D.label('主序帶', X(15000), Y(Math.pow(15000 / 5800, 6.5)), { size: 0.8, c: 'blue', dirs: [[-1, 1], [1, 1]] });
        const REG = [['紅巨星', 4200, 150, 1.1, 'red'], ['超巨星', 3800, 1e5, 0.8, 'red'], ['白矮星', 15000, 1e-3, 0.8, 'grey']]; REG.forEach(([t, T, L, h, c]) => D.ellipse(X(T), Y(L), S * 1.8, S * h, { c: null, f: c, fa: 0.25 }));
        D.stage(); arr(s.mark || [{ name: '太陽', T: 5800, L: 1 }]).forEach(m => { const x = X(num(m.T, 5800)), y = Y(num(m.L, 1)); D.dot(x, y, S * 0.22, 'gold'); D.label(String(m.name || ''), x, y, { size: 0.75, c: 'gold' }); }); REG.forEach(([t, T, L, h, c]) => D.label(t, X(T), Y(L), { size: 0.75, c, cands: [[X(T), Y(L)], [X(T), Y(L) + S * 0.6], [X(T), Y(L) - S * 0.6], [X(T) - S * 1.2, Y(L)], [X(T) + S * 1.2, Y(L)]] })); return; }
      const row = (y, list, key) => { let x = 0; list.forEach(([nm, r, c], i) => { const R = S * r; x += R; D.key(nm); D.circle(x, y, R, { c, lw: 1.4, f: c, fa: 0.6 }); D.key(null); D.text(nm, x, y + Math.max(R, S * 1.4) + S * 0.4, { size: 0.68, ay: 0, maxW: S * 3.6 }); if (i < list.length - 1) D.arrow(x + R + S * 0.25, y, x + R + S * 1.15, y, { c: 'grey', lw: 1.6, head: 7 }); x += R + S * 1.4; }); void key; };
      D.text('類似太陽（< 8 倍太陽質量）', 0, -S * 2.6, { size: 0.8, ax: 0, weight: 700, c: 'gold' }); row(0, [['星雲', 1.3, 'purple'], ['原恆星', 0.7, 'red'], ['主序星', 0.8, 'yellow'], ['紅巨星', 1.6, 'red'], ['行星狀星雲', 1.3, 'teal'], ['白矮星', 0.35, 'grey']], 'low');
      D.stage(); D.text('大質量（> 8 倍）', 0, S * 4.6, { size: 0.8, ax: 0, weight: 700, c: 'blue' }); row(S * 7.4, [['星雲', 1.3, 'purple'], ['大質量主序星', 1.0, 'blue'], ['紅超巨星', 2.0, 'red'], ['超新星', 1.6, 'gold'], ['中子星或黑洞', 0.4, 'ink']], 'high');
    }
  });
})(Kinema);
