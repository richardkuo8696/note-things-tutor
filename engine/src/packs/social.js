/* Kinema — 社會科元件包：歷史（朝代長條，依年份比例）、地理（氣候圖、人口金字塔、等高線與剖面、經緯度地球）、經濟（供需、生產可能曲線、成本曲線） */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('history', { name: '歷史', keys: ['歷史', '朝代', '年代', '世紀', '王朝', '戰爭', '革命', '帝國', '文明', '史前', '中國史', '台灣史', '世界史', '西洋史', '古代', '中世紀', '文藝復興', '工業革命', '清朝', '唐朝', '宋朝', '明朝', '漢朝', '秦朝', '日治', 'history', 'dynasty', 'century', 'empire', 'revolution', 'war', 'civilization'],
    tip: '朝代或時期長短用 dynasty（依年份比例畫，可用內建 preset），事件順序用通用 timeline，因果用 relation／process，比較用 cards。' });
  K.defPack('geo', { name: '地理', keys: ['地理', '氣候', '氣溫', '雨量', '降水', '氣候圖', '人口', '人口金字塔', '高齡化', '少子化', '等高線', '地形', '剖面', '經緯度', '緯度', '經度', '赤道', '時區', '地圖', '比例尺', 'geography', 'climate', 'climograph', 'population pyramid', 'contour', 'latitude', 'longitude', 'topographic', 'time zone'],
    tip: '氣候用 climograph（月均溫折線＋雨量長條），人口結構用 poppyramid，地形用 contour（等高線與剖面由程式算），經緯度與位置用 globe。' });
  K.defPack('econ', { name: '經濟', neg: ['需求層次', '馬斯洛'], keys: ['經濟', '經濟學', '供給', '需求', '供需', '均衡', '價格', '數量', '彈性', '價格上限', '價格下限', '剩餘', '消費者剩餘', '生產者剩餘', '機會成本', '生產可能', '邊際', '成本', '平均成本', '邊際成本', '利潤', '獨占', '完全競爭', 'gdp', '通膨', 'economics', 'supply', 'demand', 'equilibrium', 'elasticity', 'surplus', 'opportunity cost', 'ppf', 'marginal cost', 'price ceiling', 'price floor'],
    tip: '供需與均衡用 supplydemand（給直線參數，均衡點、剩餘、價格管制的短缺過剩由程式算），機會成本用 ppf，廠商成本用 costcurves。' });

  /* ---------- dynasty ---------- */
  const PRE = { china: [['夏', -2070, -1600], ['商', -1600, -1046], ['周', -1046, -256], ['秦', -221, -207], ['漢', -202, 220], ['三國', 220, 280], ['晉', 266, 420], ['南北朝', 420, 589], ['隋', 581, 618], ['唐', 618, 907], ['五代十國', 907, 979], ['宋', 960, 1279], ['元', 1271, 1368], ['明', 1368, 1644], ['清', 1644, 1912], ['民國', 1912, 2030]], taiwan: [['史前', -3000, 1624], ['荷西', 1624, 1662], ['明鄭', 1662, 1683], ['清治', 1683, 1895], ['日治', 1895, 1945], ['戰後', 1945, 2030]], europe: [['古希臘', -800, -146], ['羅馬', -509, 476], ['中世紀', 476, 1453], ['文藝復興', 1300, 1600], ['啟蒙', 1650, 1800], ['工業革命', 1760, 1900], ['現代', 1900, 2030]], japan: [['繩文', -14000, -300], ['彌生', -300, 250], ['古墳', 250, 538], ['飛鳥', 538, 710], ['奈良', 710, 794], ['平安', 794, 1185], ['鎌倉', 1185, 1333], ['室町', 1336, 1573], ['安土桃山', 1573, 1603], ['江戶', 1603, 1868], ['明治後', 1868, 2030]] };
  D_('dynasty', {
    subject: 'history', doc: '朝代／時期長條：寬度依實際年數比例，重疊的時期自動分到上下層；可用 preset（china 中國、taiwan 台灣、europe 歐洲、japan 日本）或自己給，events 標事件年份',
    props: { preset: "'china'｜'taiwan'｜'europe'｜'japan'", periods: "[['唐',618,907], ['宋',960,1279]]（年份，西元前用負數）", from: '只畫這年以後', to: '只畫這年以前', events: "[[1911,'辛亥革命']]", hl: '要強調的時期' },
    keys: '時期名稱',
    build(n, D, s) {
      const S = D.S; let P = (arr(s.periods).length ? arr(s.periods) : PRE[s.preset] || PRE.china).map(p => [String(p[0]), num(p[1], 0), num(p[2], 0)]);
      const f = s.from != null ? num(s.from, -1e9) : -1e9, t = s.to != null ? num(s.to, 1e9) : 1e9; P = P.filter(p => p[2] > f && p[1] < t).map(p => [p[0], Math.max(p[1], f), Math.min(p[2], t, new Date().getFullYear())]);
      if (!P.length) return; const a = Math.min(...P.map(p => p[1])), b = Math.max(...P.map(p => p[2])), W = S * 20, X = y => (y - a) / (b - a) * W, lanes = [];
      D.arrow(0, 0, W + S * 0.8, 0, { c: 'ink', lw: 1.6, head: 8 }); pk.ticks(a, b, 7).forEach(y => { if (y < a || y > b) return; D.line(X(y), -S * 0.2, X(y), S * 0.2, { c: 'ink', lw: 1 }); D.text(y < 0 ? '前' + (-y) : String(y), X(y), S * 0.4, { size: 0.6, ay: 0, c: 'grey' }); });
      D.stage(); const hl = arr(s.hl).map(String);
      P.forEach((p, i) => { let L = 0; while ((lanes[L] || []).some(q => p[1] < q[1] && p[2] > q[0])) L++; (lanes[L] = lanes[L] || []).push([p[1], p[2]]); const x0 = X(p[1]), x1 = X(p[2]), y = -S * 1.0 - L * S * 1.6, c = hl.includes(p[0]) ? 'red' : pk.col(i), w = x1 - x0, [tw] = D.measure(p[0], { size: 0.72 });
        D.key(p[0]); D.rect(x0, y - S * 1.2, Math.max(2, w), S * 1.2, 2, { c, lw: 1.2, f: c, fa: hl.includes(p[0]) ? 0.55 : 0.3 }); if (tw + 4 < w) D.text(p[0], (x0 + x1) / 2, y - S * 0.6, { size: 0.72, solo: true, weight: hl.includes(p[0]) ? 700 : 400 }); else { p.small = [x0 + w / 2, y - S * 1.2]; } D.key(null); });
      D.stage(); P.filter(p => p.small).forEach(p => D.label(p[0], p.small[0], p.small[1], { size: 0.62, c: 'ink', dirs: [[0, -1], [1, -1], [-1, -1]] }));
      arr(s.events).slice(0, 8).forEach(e => { const y = num(e[0], 0); if (y < a || y > b) return; D.dot(X(y), 0, S * 0.14, 'red'); D.label(String(e[1]) + '（' + (y < 0 ? '前' + -y : y) + '）', X(y), S * 1.2, { size: 0.66, c: 'red', dirs: [[0, 1], [1, 1], [-1, 1]], r: S * 0.6 }); });
    }
  });

  /* ---------- climograph ---------- */
  D_('climograph', {
    subject: 'geo', doc: '氣候圖：12 個月的平均氣溫（折線，左軸）與降水量（長條，右軸），年均溫、年雨量、溫差由程式算，並大略判斷氣候類型',
    props: { temp: '月均溫 12 個 °C', rain: '月雨量 12 個 mm', place: '地名', south: 'true＝南半球' },
    keys: "'temp'、'rain'",
    build(n, D, s) {
      const S = D.S, T = arr(s.temp || [16, 16, 18, 22, 25, 28, 30, 29, 27, 24, 21, 18]).map(v => num(v, 0)).slice(0, 12), R = arr(s.rain || [83, 170, 180, 178, 231, 325, 245, 322, 361, 148, 83, 73]).map(v => num(v, 0)).slice(0, 12);
      const W = S * 15, H = S * 8.5, tmin = Math.min(-10, Math.floor(Math.min(...T) / 10) * 10), tmax = Math.max(40, Math.ceil(Math.max(...T) / 10) * 10), rmax = Math.max(400, Math.ceil(Math.max(...R) / 100) * 100), X = i => (i + 0.5) / 12 * W, YT = v => -(v - tmin) / (tmax - tmin) * H, YR = v => -v / rmax * H;
      D.line(0, 0, W, 0, { c: 'ink', lw: 1.4 }); D.line(0, 0, 0, -H, { c: 'red', lw: 1.4 }); D.line(W, 0, W, -H, { c: 'blue', lw: 1.4 });
      pk.ticks(tmin, tmax, 5).forEach(v => D.text(String(v), -S * 0.3, YT(v), { size: 0.6, ax: 1, c: 'red' })); pk.ticks(0, rmax, 4).forEach(v => D.text(String(v), W + S * 0.3, YR(v), { size: 0.6, ax: 0, c: 'blue' }));
      D.text('°C', 0, -H - S * 0.4, { size: 0.68, ay: 1, c: 'red' }); D.text('mm', W, -H - S * 0.4, { size: 0.68, ay: 1, c: 'blue' }); for (let i = 0; i < 12; i++) D.text(String(i + 1), X(i), S * 0.3, { size: 0.6, ay: 0, c: 'grey' });
      D.stage(); D.key('rain'); R.forEach((v, i) => D.rect(X(i) - W / 30, YR(v), W / 15, -YR(v), 1, { c: 'blue', lw: 1, f: 'blue', fa: 0.35 })); D.key(null);
      D.stage(); D.key('temp'); D.poly(T.map((v, i) => [X(i), YT(v)]), false, { c: 'red', lw: 2.6 }); T.forEach((v, i) => D.dot(X(i), YT(v), S * 0.12, 'red')); D.key(null);
      const avg = T.reduce((a, b) => a + b, 0) / 12, tot = R.reduce((a, b) => a + b, 0), rng = Math.max(...T) - Math.min(...T), dryM = R.filter(v => v < 30).length;
      const mn = Math.min(...T), mxT = Math.max(...T), sw = s.south ? [9, 10, 11, 0, 1, 2] : [3, 4, 5, 6, 7, 8], sumR = sw.reduce((q, i) => q + R[i], 0) / Math.max(1, tot), type = mxT < 10 ? '寒帶' : tot < 250 ? '沙漠（乾燥）' : tot < 500 ? '草原（半乾燥）' : mn >= 18 ? (dryM >= 3 ? '熱帶莽原（乾濕季分明）' : '熱帶雨林／熱帶季風') : mn >= 10 ? (sumR > 0.7 ? '副熱帶季風（夏雨）' : sumR < 0.3 ? '地中海型（冬雨）' : '副熱帶濕潤') : mn < -3 ? '溫帶大陸性' : (sumR > 0.7 ? '溫帶季風' : sumR < 0.3 ? '地中海型（冬雨）' : '溫帶海洋性');
      D.foot((s.place ? s.place + '：' : '') + '年均溫 ' + fmt(avg, 1) + '°C、年雨量 ' + fmt(tot, 0) + ' mm、年溫差 ' + fmt(rng, 1) + '°C', { size: 0.78, gap: 0.8 }); D.foot('大略判斷：' + type, { size: 0.72, c: 'grey', gap: 0.25 });
    }
  });

  /* ---------- poppyramid ---------- */
  D_('poppyramid', {
    subject: 'geo', doc: '人口金字塔：各年齡層男（左）女（右）人口比例，扶養比、老化指數、類型（擴張型、穩定型、收縮型）由程式算',
    props: { male: '各年齡層男性比例或人數（由年輕到老，每 5 或 10 歲一組）', female: '女性', groups: "年齡標籤 ['0-9','10-19',…]（選用）", title: '地區與年份' },
    keys: "'male'、'female'",
    build(n, D, s) {
      const S = D.S, M = arr(s.male || [4, 4.5, 6, 7.5, 8, 7.5, 6, 3.5, 1.5]).map(v => num(v, 0)), F = arr(s.female || [3.8, 4.3, 5.8, 7.4, 8.1, 7.9, 6.8, 4.4, 2.4]).map(v => num(v, 0)), N = Math.min(M.length, F.length, 21), step = N > 12 ? 5 : 10;
      const G = arr(s.groups).length ? arr(s.groups).map(String) : Array.from({ length: N }, (_, i) => i === N - 1 ? i * step + '+' : i * step + '-' + (i * step + step - 1)), mx = Math.max(...M, ...F), W = S * 8, bh = Math.min(S * 1.1, S * 11 / N), mid = S * 1.8;
      for (let i = 0; i < N; i++) { const y = -(i + 1) * bh; D.text(G[i], 0, y + bh / 2, { size: Math.min(0.62, bh / S * 0.6), c: 'grey' }); D.key('male'); D.rect(-mid - M[i] / mx * W, y + 1, M[i] / mx * W, bh - 2, 1, { c: 'blue', lw: 1, f: 'blue', fa: 0.4 }); D.key(null); D.key('female'); D.rect(mid, y + 1, F[i] / mx * W, bh - 2, 1, { c: 'red', lw: 1, f: 'red', fa: 0.4 }); D.key(null); }
      D.text('男', -mid - W / 2, -N * bh - S * 0.5, { size: 0.85, ay: 1, c: 'blue', weight: 700 }); D.text('女', mid + W / 2, -N * bh - S * 0.5, { size: 0.85, ay: 1, c: 'red', weight: 700 });
      const tot = i => M[i] + F[i], sum = (a, b) => { let t = 0; for (let i = a; i < b; i++) t += tot(i); return t; }, k15 = Math.round(15 / step), k65 = Math.round(65 / step), young = sum(0, Math.min(N, k15)), work = sum(Math.min(N, k15), Math.min(N, k65)), old = sum(Math.min(N, k65), N);
      const shape = tot(0) > tot(Math.floor(N / 2)) * 1.1 ? '擴張型（年輕人多）' : tot(0) < tot(Math.floor(N / 2)) * 0.8 ? '收縮型（少子化、高齡化）' : '穩定型';
      D.stage(); D.foot((s.title ? s.title + '：' : '') + shape, { size: 0.82, weight: 700, gap: 0.8 }); D.foot('扶養比 ' + fmt((young + old) / work * 100, 1) + '%　老化指數 ' + fmt(old / Math.max(1e-9, young) * 100, 1) + '%（' + (step === 5 ? '' : '約略，') + '0–14／15–64／65+）', { size: 0.7, c: 'grey', gap: 0.25 });
    }
  });

  /* ---------- contour ---------- */
  D_('contour', {
    subject: 'geo', doc: '等高線地形圖：給幾座山（位置、高度、寬度），程式算出等高線（線越密坡越陡），並沿一條線畫出地形剖面圖',
    props: { hills: '[{x:0.3,y:0.4,h:800,r:0.2}, …]（x、y 在 0–1）', interval: '等高距 m（預設 100）', section: '剖面線 [[0,0.4],[1,0.4]]（預設水平穿過第一座山）' },
    keys: "'map'、'section'",
    build(n, D, s) {
      const S = D.S, Hs = arr(s.hills || [{ x: 0.32, y: 0.45, h: 900, r: 0.18 }, { x: 0.7, y: 0.55, h: 600, r: 0.12 }]).slice(0, 5).map(h => ({ x: num(h.x, 0.5), y: num(h.y, 0.5), h: num(h.h, 500), r: Math.max(0.03, num(h.r, 0.15)) }));
      const z = (x, y) => Hs.reduce((a, h) => a + h.h * Math.exp(-((x - h.x) ** 2 + (y - h.y) ** 2) / (2 * h.r * h.r)), 0), W = S * 14, H = S * 10, Nx = 70, Ny = 50, iv = num(s.interval, 100), zmax = Math.max(...Hs.map(h => z(h.x, h.y)));
      D.rect(0, 0, W, H, 0, { c: 'ink', lw: 1.6 }); D.stage(); D.key('map');
      const V = []; for (let j = 0; j <= Ny; j++) { V.push([]); for (let i = 0; i <= Nx; i++) V[j].push(z(i / Nx, j / Ny)); }
      for (let lev = iv, li = 0; lev < zmax; lev += iv, li++) { const segs = []; for (let j = 0; j < Ny; j++) for (let i = 0; i < Nx; i++) { const a = V[j][i], b = V[j][i + 1], c = V[j + 1][i + 1], d = V[j + 1][i], P = []; const e = (v1, v2, x1, y1, x2, y2) => { if ((v1 - lev) * (v2 - lev) < 0) { const t = (lev - v1) / (v2 - v1); P.push([(x1 + (x2 - x1) * t) / Nx * W, (y1 + (y2 - y1) * t) / Ny * H]); } }; e(a, b, i, j, i + 1, j); e(b, c, i + 1, j, i + 1, j + 1); e(c, d, i + 1, j + 1, i, j + 1); e(d, a, i, j + 1, i, j); if (P.length >= 2) segs.push([P[0], P[1]]); if (P.length === 4) segs.push([P[2], P[3]]); }
        const bold = (li + 1) % 5 === 0; segs.forEach(([p, q]) => D.line(p[0], p[1], q[0], q[1], { c: 'gold', lw: bold ? 2 : 1.1 })); }
      D.key(null); Hs.forEach(h => { D.dot(h.x * W, h.y * H, S * 0.12, 'red'); D.text('▲' + fmt(z(h.x, h.y), 0), h.x * W, h.y * H - S * 0.3, { size: 0.62, ay: 1, c: 'red', bg: true }); });
      const sec = Array.isArray(s.section) ? s.section : [[0, Hs[0].y], [1, Hs[0].y]], [p0, p1] = sec; D.stage(); D.key('section'); D.line(p0[0] * W, p0[1] * H, p1[0] * W, p1[1] * H, { c: 'blue', lw: 2, dash: [6, 4] }); D.text('A', p0[0] * W - S * 0.3, p0[1] * H, { size: 0.75, ax: 1, c: 'blue', weight: 700 }); D.text('B', p1[0] * W + S * 0.3, p1[1] * H, { size: 0.75, ax: 0, c: 'blue', weight: 700 });
      const y0 = H + S * 5.5, ph = S * 3.6, pts = []; for (let i = 0; i <= 100; i++) { const t = i / 100, x = p0[0] + (p1[0] - p0[0]) * t, y = p0[1] + (p1[1] - p0[1]) * t; pts.push([t * W, y0 - z(x, y) / zmax * ph]); }
      D.line(0, y0, W, y0, { c: 'ink', lw: 1.2 }); D.poly([[0, y0]].concat(pts, [[W, y0]]), true, { c: 'gold', lw: 2, f: 'gold', fa: 0.25 }); D.text('A', 0, y0 + S * 0.3, { size: 0.7, ay: 0, c: 'blue' }); D.text('B', W, y0 + S * 0.3, { size: 0.7, ay: 0, c: 'blue' }); D.text('剖面（高度誇大）', W / 2, y0 + S * 0.3, { size: 0.68, ay: 0, c: 'grey' }); D.key(null);
      D.text('等高距 ' + iv + ' m，每 5 條加粗；線越密坡越陡', W / 2, H + S * 0.4, { size: 0.68, ay: 0, c: 'grey' });
    }
  });

  /* ---------- globe ---------- */
  D_('globe', {
    subject: 'geo', doc: '地球儀：經緯線（正射投影，可轉角度），赤道、回歸線、極圈，標出指定的地點（緯度、經度）；可顯示兩地的經度差＝時差',
    props: { places: "[{name:'台北', lat:25, lon:121.5}, {name:'倫敦', lat:51.5, lon:0}]", center: '面向的經度（預設第一個地點）', tilt: '往北傾斜的角度（預設 20）', lines: 'false＝不標特殊緯線' },
    keys: '地名',
    build(n, D, s) {
      const S = D.S, R = S * 6, Pl = arr(s.places || [{ name: '台北', lat: 25, lon: 121.5 }]).slice(0, 5).map(p => ({ name: String(p.name || ''), lat: num(p.lat, 0), lon: num(p.lon, 0) })), l0 = (s.center != null ? num(s.center, 0) : (Pl[0] ? Pl[0].lon : 0)) * Math.PI / 180, tl = num(s.tilt, 20) * Math.PI / 180;
      const pr = (lat, lon) => { const la = lat * Math.PI / 180, lo = lon * Math.PI / 180 - l0, x = Math.cos(la) * Math.sin(lo), y = Math.sin(la), zz = Math.cos(la) * Math.cos(lo), y2 = y * Math.cos(tl) - zz * Math.sin(tl), z2 = y * Math.sin(tl) + zz * Math.cos(tl); return [x * R, -y2 * R, z2]; };
      D.circle(0, 0, R, { c: 'ink', lw: 2, f: 'blue', fa: 0.12 });
      const curve = (fn, st) => { let seg = []; const out = () => { if (seg.length > 1) D.poly(seg, false, st); seg = []; }; for (let i = 0; i <= 90; i++) { const p = fn(i / 90); if (p[2] < 0) { out(); continue; } seg.push([p[0], p[1]]); } out(); };
      for (let la = -60; la <= 60; la += 30) curve(t => pr(la, -180 + 360 * t), { c: 'grey', lw: la === 0 ? 2 : 0.8, op: 0.8 }); for (let lo = -180; lo < 180; lo += 30) curve(t => pr(-90 + 180 * t, lo), { c: 'grey', lw: 0.8, op: 0.8 });
      if (s.lines !== false) { D.stage(); [[23.5, '北回歸線', 'red'], [-23.5, '南回歸線', 'red'], [66.5, '北極圈', 'teal'], [0, '赤道', 'gold']].forEach(([la, nm, c]) => { curve(t => pr(la, -180 + 360 * t), { c, lw: 1.6, dash: la ? [5, 4] : null }); }); }
      D.stage(); const labs = []; Pl.forEach((p, i) => { const q = pr(p.lat, p.lon); if (q[2] < 0) return; D.key(p.name); D.dot(q[0], q[1], S * 0.2, pk.col(i)); D.key(null); labs.push([p, q, i]); });
      if (s.lines !== false) [[23.5, '北回歸線', 'red'], [0, '赤道', 'gold'], [66.5, '北極圈', 'teal']].forEach(([la, nm, c]) => { const q = pr(la, l0 * 180 / Math.PI + 55); if (q[2] > 0) D.label(nm, q[0], q[1], { size: 0.62, c, bg: true }); });
      labs.forEach(([p, q, i]) => D.label(p.name + '（' + Math.abs(p.lat) + '°' + (p.lat >= 0 ? 'N' : 'S') + '，' + Math.abs(p.lon) + '°' + (p.lon >= 0 ? 'E' : 'W') + '）', q[0], q[1], { size: 0.72, c: pk.col(i), weight: 700 }));
      if (Pl.length >= 2) { const d = Pl[0].lon - Pl[1].lon; D.foot(Pl[0].name + ' 與 ' + Pl[1].name + ' 經度差 ' + fmt(Math.abs(d), 1) + '° → 時差約 ' + fmt(Math.abs(d) / 15, 1) + ' 小時（' + (d > 0 ? Pl[0].name : Pl[1].name) + '較早）', { size: 0.75, gap: 0.7 }); }
    }
  });

  /* ---------- supplydemand ---------- */
  D_('supplydemand', {
    subject: 'econ', doc: '供需圖：需求 P = a − bQ、供給 P = c + dQ，均衡價量、消費者剩餘、生產者剩餘由程式算並塗色；可畫需求或供給移動、價格上限／下限造成的短缺或過剩',
    props: { demand: '[a, b]（預設 [10, 1]）', supply: '[c, d]（預設 [2, 1]）', shift: "{supply: 2} 供給增加（右移）、{demand: -2} 需求減少（左移）：正數＝增加，畫新線與新均衡", ceiling: '價格上限', floor: '價格下限', surplus: 'false＝不塗剩餘', labels: "{x:'數量', y:'價格'}" },
    keys: "'demand'、'supply'、'cs'、'ps'、'eq'",
    build(n, D, s) {
      const S = D.S, [a, b] = arr(s.demand || [10, 1]).map(Number), [c, d] = arr(s.supply || [2, 1]).map(Number), Qe = (a - c) / (b + d), Pe = a - b * Qe, Qm = Math.max(a / b, Qe * 2) * 1.05, Pm = Math.max(a, c + d * Qm) * 1.05;
      const A = pk.axes(D, { x: [0, Qm], y: [0, Math.min(Pm, a * 1.15)], w: S * 13, h: S * 10, xl: (s.labels && s.labels.x) || '數量 Q', yl: (s.labels && s.labels.y) || '價格 P', nx: 0, ny: 0 });
      if (s.surplus !== false && !s.ceiling && !s.floor) { D.key('cs'); D.poly([[A.X(0), A.Y(a)], [A.X(Qe), A.Y(Pe)], [A.X(0), A.Y(Pe)]], true, { c: null, f: 'blue', fa: 0.25 }); D.key(null); D.key('ps'); D.poly([[A.X(0), A.Y(Pe)], [A.X(Qe), A.Y(Pe)], [A.X(0), A.Y(Math.max(0, c))]], true, { c: null, f: 'green', fa: 0.25 }); D.key(null); }
      D.stage(); D.key('demand'); pk.plot(D, A, q => a - b * q, { c: 'blue', lw: 2.8 }, 0, Math.min(Qm, a / b)); D.key(null); D.key('supply'); pk.plot(D, A, q => c + d * q, { c: 'red', lw: 2.8 }); D.key(null);
      D.stage(); D.key('eq'); D.line(A.X(Qe), A.Y(Pe), A.X(Qe), 0, { c: 'grey', lw: 1, dash: [4, 4] }); D.line(A.X(Qe), A.Y(Pe), 0, A.Y(Pe), { c: 'grey', lw: 1, dash: [4, 4] }); D.dot(A.X(Qe), A.Y(Pe), S * 0.2, 'ink'); D.text('Q* = ' + fmt(Qe, 2), A.X(Qe), S * 0.4, { size: 0.68, ay: 0 }); D.text('P* = ' + fmt(Pe, 2), -S * 0.3, A.Y(Pe), { size: 0.68, ax: 1 }); D.key(null);
      const notes = [];
      if (s.shift) { D.stage(); const sd = num(s.shift.demand, 0), ss = num(s.shift.supply, 0), a2 = a + sd, c2 = c - ss, Q2 = (a2 - c2) / (b + d), P2 = a2 - b * Q2; if (sd) { pk.plot(D, A, q => a2 - b * q, { c: 'blue', lw: 2, dash: [6, 4] }, 0, Math.min(Qm, a2 / b)); D.label("D'", A.X(Math.min(Qm, a2 / b) * 0.9), A.Y(a2 - b * Math.min(Qm, a2 / b) * 0.9), { size: 0.8, c: 'blue' }); } if (ss) { pk.plot(D, A, q => c2 + d * q, { c: 'red', lw: 2, dash: [6, 4] }); D.label("S'", A.X(Qm * 0.92), A.Y(c2 + d * Qm * 0.92), { size: 0.8, c: 'red' }); } D.dot(A.X(Q2), A.Y(P2), S * 0.2, 'purple'); D.line(A.X(Q2), A.Y(P2), A.X(Q2), 0, { c: 'purple', lw: 1, dash: [3, 4] }); notes.push('新均衡：Q = ' + fmt(Q2, 2) + '、P = ' + fmt(P2, 2) + '（價格' + (P2 > Pe ? '上升' : '下降') + '、數量' + (Q2 > Qe ? '增加' : '減少') + '）'); }
      [['ceiling', '價格上限', '短缺'], ['floor', '價格下限', '過剩']].forEach(([k, nm, eff]) => { if (s[k] == null) return; const p = num(s[k], Pe), qd = (a - p) / b, qs = (p - c) / d; D.stage(); D.line(0, A.Y(p), A.X(Qm), A.Y(p), { c: 'purple', lw: 2 }); D.text(nm + ' ' + p, A.X(Qm), A.Y(p) - S * 0.2, { size: 0.7, ax: 1, ay: 1, c: 'purple' }); const binding = k === 'ceiling' ? p < Pe : p > Pe; if (binding) { D.line(A.X(Math.min(qd, qs)), A.Y(p), A.X(Math.max(qd, qs)), A.Y(p), { c: 'red', lw: 5, op: 0.6 }); notes.push(nm + '有效：Qd = ' + fmt(qd, 2) + '，Qs = ' + fmt(qs, 2) + ' → ' + eff + ' ' + fmt(Math.abs(qd - qs), 2)); } else notes.push(nm + '沒有約束力（' + (k === 'ceiling' ? '高於' : '低於') + '均衡價格）'); });
      D.stage(); D.label('D', A.X(Math.min(Qm, a / b) * 0.85), A.Y(a - b * Math.min(Qm, a / b) * 0.85), { size: 0.9, c: 'blue', weight: 700 }); D.label('S', A.X(Qm * 0.85), A.Y(c + d * Qm * 0.85), { size: 0.9, c: 'red', weight: 700 });
      if (s.surplus !== false && !s.ceiling && !s.floor) { D.text('消費者剩餘 ' + fmt(0.5 * Qe * (a - Pe), 2), A.X(Qe * 0.3), A.Y((a + 2 * Pe) / 3), { size: 0.62, c: 'blue', bg: true }); D.text('生產者剩餘 ' + fmt(0.5 * Qe * (Pe - Math.max(0, c)), 2), A.X(Qe * 0.3), A.Y((2 * Pe + Math.max(0, c)) / 3), { size: 0.62, c: 'green', bg: true }); }
      notes.forEach((t, i) => D.foot(t, { size: 0.75, gap: i ? 0.25 : 0.9 }));
    }
  });

  /* ---------- ppf ---------- */
  D_('ppf', {
    subject: 'econ', doc: '生產可能曲線：凹向原點的曲線，標出有效率（曲線上）、無效率（內部）、無法達成（外部）的點，兩點間的機會成本由程式算；grow:true 畫經濟成長外移',
    props: { goods: "['A 產品','B 產品']", max: '[A 最多, B 最多]（預設 [100, 80]）', points: "[{a:60, b:50, label:'P'}]", grow: 'true＝曲線外移' },
    keys: "'curve'、點的 label",
    build(n, D, s) {
      const S = D.S, [ga, gb] = arr(s.goods || ['手機', '電腦']).map(String), [ma, mb] = arr(s.max || [100, 80]).map(Number), f = x => mb * Math.sqrt(Math.max(0, 1 - (x / ma) ** 2));
      const A = pk.axes(D, { x: [0, ma * (s.grow ? 1.35 : 1.15)], y: [0, mb * (s.grow ? 1.35 : 1.15)], w: S * 12, h: S * 10, xl: ga, yl: gb });
      D.stage(); D.key('curve'); D.poly([[0, A.Y(0)]].concat(Array.from({ length: 61 }, (_, i) => { const x = ma * i / 60; return [A.X(x), A.Y(f(x))]; })).slice(1), false, { c: 'blue', lw: 3 }); D.key(null);
      if (s.grow) { pk.plot(D, A, x => mb * 1.25 * Math.sqrt(Math.max(0, 1 - (x / (ma * 1.25)) ** 2)), { c: 'green', lw: 2, dash: [6, 4] }, 0, ma * 1.25 - 1e-6); D.label('經濟成長', A.X(ma * 0.88), A.Y(mb * 1.25 * Math.sqrt(1 - (0.88 / 1.25) ** 2)), { size: 0.75, c: 'green' }); }
      D.stage(); const P = arr(s.points || [{ a: 40, b: f(40), label: 'A' }, { a: 80, b: f(80), label: 'B' }, { a: 40, b: 40, label: 'C' }, { a: 90, b: 70, label: 'D' }]).slice(0, 5).map(p => ({ a: num(p.a, 0), b: num(p.b, 0), label: String(p.label || '') }));
      P.forEach(p => { const fb = f(p.a), st = Math.abs(p.b - fb) < mb * 0.02 ? ['有效率', 'blue'] : p.b < fb ? ['無效率（資源閒置）', 'gold'] : ['目前達不到', 'red']; D.key(p.label); D.dot(A.X(p.a), A.Y(p.b), S * 0.2, st[1]); D.label(p.label + '：' + st[0], A.X(p.a), A.Y(p.b), { size: 0.7, c: st[1] }); D.key(null); });
      const on = P.filter(p => Math.abs(p.b - f(p.a)) < mb * 0.02); if (on.length >= 2) { const [p, q] = on; D.foot('從 ' + p.label + ' 到 ' + q.label + '：多生產 ' + fmt(q.a - p.a, 1) + ' 個' + ga + '，要放棄 ' + fmt(p.b - q.b, 1) + ' 個' + gb + ' → 機會成本 ' + fmt((p.b - q.b) / (q.a - p.a), 2) + '（遞增）', { size: 0.72, gap: 0.8 }); }
    }
  });

  /* ---------- costcurves ---------- */
  D_('costcurves', {
    subject: 'econ', doc: '廠商成本曲線：邊際成本 MC、平均總成本 ATC、平均變動成本 AVC（由總成本函數算），MC 穿過 ATC 與 AVC 的最低點自動標出；給價格時標出利潤最大產量與利潤／虧損',
    props: { fc: '固定成本（預設 100）', vc: '變動成本 [a, b, c]：VC = aQ − bQ² + cQ³（預設 [20, 2, 0.1]）', price: '市場價格（選用，完全競爭）' },
    keys: "'MC'、'ATC'、'AVC'、'profit'",
    build(n, D, s) {
      const S = D.S, FC = num(s.fc, 100), [a, b, c] = arr(s.vc || [20, 2, 0.1]).map(Number), VC = q => a * q - b * q * q + c * q ** 3, MC = q => a - 2 * b * q + 3 * c * q * q, ATC = q => (FC + VC(q)) / q, AVC = q => VC(q) / q;
      let qm = 1, qv = 1; for (let q = 0.5; q < 40; q += 0.01) { if (ATC(q) < ATC(qm)) qm = q; if (AVC(q) < AVC(qv)) qv = q; } const Qmax = qm * 1.9, Pmax = Math.max(MC(Qmax), ATC(qm) * 2.2);
      const A = pk.axes(D, { x: [0, Qmax], y: [0, Pmax], w: S * 13, h: S * 10, xl: '產量 Q', yl: '成本／價格', nx: 0, ny: 0 });
      D.stage(); [['MC', MC, 'red'], ['ATC', ATC, 'blue'], ['AVC', AVC, 'green']].forEach(([k, fn, col]) => { D.key(k); pk.plot(D, A, fn, { c: col, lw: 2.6 }, Qmax * 0.06, Qmax); D.key(null); });
      D.stage(); D.dot(A.X(qm), A.Y(ATC(qm)), S * 0.18, 'blue'); D.dot(A.X(qv), A.Y(AVC(qv)), S * 0.18, 'green');
      const notes = [];
      if (s.price != null) { const P = num(s.price, 0); let q = qv; for (let x = qv; x < Qmax; x += 0.01) if (MC(x) <= P) q = x; D.stage(); D.line(0, A.Y(P), A.X(Qmax), A.Y(P), { c: 'purple', lw: 2 }); D.text('P = MR = ' + P, -S * 0.3, A.Y(P), { size: 0.7, ax: 1, c: 'purple' }); const pr = (P - ATC(q)) * q; D.key('profit'); D.rect(0, Math.min(A.Y(P), A.Y(ATC(q))), A.X(q), Math.abs(A.Y(P) - A.Y(ATC(q))), 0, { c: null, f: pr >= 0 ? 'green' : 'red', fa: 0.25 }); D.key(null); D.line(A.X(q), A.Y(P), A.X(q), 0, { c: 'grey', lw: 1, dash: [4, 4] }); notes.push('P = MC 時利潤最大：Q ≈ ' + fmt(q, 1) + '，' + (pr >= 0 ? '利潤 ' : '虧損 ') + fmt(Math.abs(pr), 1) + (P < AVC(qv) ? '（低於 AVC 最低點 → 應停業）' : '')); }
      D.stage(); [['MC', MC, 'red'], ['ATC', ATC, 'blue'], ['AVC', AVC, 'green']].forEach(([k, fn, col]) => D.label(k, A.X(Qmax * 0.97), A.Y(fn(Qmax * 0.97)), { size: 0.85, c: col, weight: 700, dirs: [[1, 0], [1, -1], [1, 1]] }));
      D.foot('MC 穿過 ATC、AVC 的最低點（ATC 最低在 Q ≈ ' + fmt(qm, 1) + '）', { size: 0.72, c: 'grey', gap: 0.8 }); notes.forEach(t => D.foot(t, { size: 0.75, gap: 0.25 }));
    }
  });
})(Kinema);
