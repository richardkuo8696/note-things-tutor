/* Kinema — 藝術與音樂元件包：色相環（真實顏色、配色法由程式算）、透視、光影、臉部比例、構圖；五線譜、鋼琴鍵盤（和弦音階由程式算）、五度圈、節奏 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('art', { name: '美術與繪畫', keys: ['美術', '繪畫', '畫畫', '素描', '學畫', '色彩', '色相', '色相環', '互補色', '對比色', '類似色', '三原色', '明度', '彩度', '配色', '透視', '一點透視', '兩點透視', '消失點', '地平線', '光影', '明暗', '陰影', '高光', '投影', '臉部比例', '人像', '五官', '構圖', '三分法', '黃金比例', '設計', 'art', 'drawing', 'painting', 'sketch', 'color wheel', 'complementary', 'perspective', 'vanishing point', 'shading', 'light and shadow', 'portrait', 'composition', 'rule of thirds', 'design'],
    tip: '配色用 colorwheel（真實顏色，給主色與配色法），透視用 perspective，光影用 shading，人臉比例用 face，構圖用 composition。都附畫法步驟（step 可分段出現）。' });
  K.defPack('music', { name: '音樂', keys: ['音樂', '樂理', '五線譜', '音符', '譜號', '高音譜號', '低音譜號', '音階', '大調', '小調', '和弦', '和聲', '三和弦', '七和弦', '音程', '升記號', '降記號', '調號', '五度圈', '節奏', '拍號', '拍子', '全音符', '四分音符', '八分音符', '鋼琴', '鍵盤', '吉他', 'music', 'music theory', 'staff', 'note', 'scale', 'major', 'minor', 'chord', 'interval', 'key signature', 'circle of fifths', 'rhythm', 'time signature', 'piano'],
    tip: '音符位置用 staff（給音名，位置、加線、升降記號由程式算），和弦音階用 keyboard（給 chord 或 scale 名稱，組成音由程式算），調性關係用 fifths，節奏用 rhythm。' });

  /* ---------- colorwheel ---------- */
  const HN = ['紅', '紅橙', '橙', '黃橙', '黃', '黃綠', '綠', '藍綠', '藍', '藍紫', '紫', '紅紫'], HU = [0, 20, 32, 45, 58, 85, 125, 170, 215, 250, 275, 320];
  D_('colorwheel', {
    subject: 'art', doc: '色相環（12 色，真實顏色）：給主色與配色法，程式算出互補、類似、三角、分裂互補、四角配色的位置並連線；也可顯示明度／彩度變化',
    props: { base: '主色序號 0–11 或名稱（紅、橙、黃…）', scheme: "'complementary' 互補｜'analogous' 類似｜'triadic' 三角｜'split' 分裂互補｜'tetradic' 四角｜'none'", tints: 'true＝下方畫主色的明度、彩度變化' },
    keys: "'wheel'、'scheme'",
    build(n, D, s) {
      const S = D.S, R = S * 5, r0 = S * 2.4; let b = typeof s.base === 'number' ? s.base : HN.indexOf(String(s.base || '紅')); if (b < 0) b = 0; const sch = String(s.scheme || 'complementary');
      const offs = { complementary: [0, 6], analogous: [-1, 0, 1], triadic: [0, 4, 8], split: [0, 5, 7], tetradic: [0, 3, 6, 9], none: [0] }[sch] || [0, 6], picks = offs.map(o => ((b + o) % 12 + 12) % 12);
      n.cw = { R, r0, picks, tints: !!s.tints };
      D.key('wheel'); D.circle(0, 0, R + S * 0.1, { c: null }); D.key(null);
      D.stage(); D.key('scheme'); const P = picks.map(i => { const a = (i / 12) * 2 * Math.PI - Math.PI / 2; return [(R - S * 1.3) * Math.cos(a), (R - S * 1.3) * Math.sin(a)]; }); if (P.length > 1) D.poly(P, P.length > 2, { c: 'ink', lw: 2.4 }); D.key(null);
      D.stage(); picks.forEach(i => { const a = (i / 12) * 2 * Math.PI - Math.PI / 2; D.text(HN[i], (R + S * 1.0) * Math.cos(a), (R + S * 0.8) * Math.sin(a), { size: 0.8, weight: 700 }); });
      const NM = { complementary: '互補色：對比最強、最搶眼', analogous: '類似色：和諧、柔和', triadic: '三角配色：活潑又平衡', split: '分裂互補：有對比但比互補溫和', tetradic: '四角配色：豐富，需選一主色', none: '' };
      if (s.tints) { const y = R + S * 2.4; D.text('明度（加白→加黑）', -R - S * 0.5, y + S * 0.7, { size: 0.68, ax: 1, c: 'grey' }); D.text('彩度（鮮→灰）', -R - S * 0.5, y + S * 2.3, { size: 0.68, ax: 1, c: 'grey' }); D.rect(-R, y, R * 2, S * 1.4, 0, { c: null }); D.rect(-R, y + S * 1.6, R * 2, S * 1.4, 0, { c: null }); n.cw.ty = y; }
      D.foot(NM[sch] || '', { size: 0.8, gap: s.tints ? 0.4 : 0.8 });
    },
    paint(n, pen) { const F = n.cw, ctx = pen.ctx, S = n.R.S; for (let i = 0; i < 12; i++) { const a0 = (i - 0.5) / 12 * 2 * Math.PI - Math.PI / 2, a1 = (i + 0.5) / 12 * 2 * Math.PI - Math.PI / 2, on = F.picks.includes(i); ctx.beginPath(); ctx.arc(0, 0, F.R + (on ? S * 0.35 : 0), a0, a1); ctx.arc(0, 0, F.r0, a1, a0, true); ctx.closePath(); ctx.fillStyle = 'hsl(' + HU[i] + ',85%,52%)'; ctx.fill(); ctx.lineWidth = on ? 3 : 1.5; ctx.strokeStyle = on ? pen.col('ink') : 'rgba(255,255,255,0.8)'; ctx.stroke(); }
      if (F.tints) { const h = HU[F.picks[0]], y = F.ty, W = F.R * 2; for (let k = 0; k < 9; k++) { ctx.fillStyle = 'hsl(' + h + ',85%,' + (92 - k * 10) + '%)'; ctx.fillRect(-F.R + k * W / 9, y, W / 9 + 0.5, S * 1.4); ctx.fillStyle = 'hsl(' + h + ',' + (90 - k * 11) + '%,50%)'; ctx.fillRect(-F.R + k * W / 9, y + S * 1.6, W / 9 + 0.5, S * 1.4); } } }
  });

  /* ---------- perspective ---------- */
  D_('perspective', {
    subject: 'art', doc: '透視畫法：一點或兩點透視的箱子，地平線、消失點、輔助線由程式算好；step 分段：1 地平線與消失點 → 2 前緣 → 3 拉到消失點的線 → 4 完成的形體',
    props: { kind: "'one' 一點透視｜'two' 兩點透視（預設）", boxes: '箱子數（1–3）', horizon: "'high'｜'mid'｜'low'（視角高低）" },
    keys: "'horizon'、'vp'、'guides'、'box'",
    build(n, D, s) {
      const S = D.S, two = s.kind !== 'one', W = S * 18, hy = { high: S * 1.5, mid: S * 4.5, low: S * 8 }[s.horizon] || S * 4.5, NB = Math.max(1, Math.min(3, num(s.boxes, 1)));
      D.step(1); D.key('horizon'); D.line(0, hy, W, hy, { c: 'blue', lw: 1.6 }); D.text('地平線（視線高度）', W, hy - S * 0.3, { size: 0.66, ax: 1, ay: 1, c: 'blue' }); D.key(null);
      const V1 = two ? [0, hy] : [W / 2, hy], V2 = [W, hy]; D.key('vp'); D.dot(V1[0], V1[1], S * 0.2, 'red'); if (two) D.dot(V2[0], V2[1], S * 0.2, 'red'); D.key(null);
      const isect = (p1, p2, p3, p4) => { const d = (p1[0] - p2[0]) * (p3[1] - p4[1]) - (p1[1] - p2[1]) * (p3[0] - p4[0]); const t = ((p1[0] - p3[0]) * (p3[1] - p4[1]) - (p1[1] - p3[1]) * (p3[0] - p4[0])) / d; return [p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])]; };
      for (let k = 0; k < NB; k++) { const cx = two ? W * (0.5 + (k - (NB - 1) / 2) * 0.28) : W * (0.25 + k * 0.25), top = S * (6 + (k % 2) * 1.5), h = S * (3 + (k % 2) * 1.2), A = [cx, top], B = [cx, top + h];
        if (two) { D.step(2); D.key('box'); D.line(A[0], A[1], B[0], B[1], { c: 'ink', lw: 2.6 }); D.key(null); D.step(3); D.key('guides'); [A, B].forEach(p => { D.line(p[0], p[1], V1[0], V1[1], { c: 'grey', lw: 0.9, dash: [4, 4] }); D.line(p[0], p[1], V2[0], V2[1], { c: 'grey', lw: 0.9, dash: [4, 4] }); }); D.key(null);
          const L = cx - S * 2.6, Rr = cx + S * 3.2, Atl = isect(A, V1, [L, 0], [L, 10]), Abl = isect(B, V1, [L, 0], [L, 10]), Atr = isect(A, V2, [Rr, 0], [Rr, 10]), Abr = isect(B, V2, [Rr, 0], [Rr, 10]);
          D.step(4); D.key('box'); D.poly([A, Atl, Abl, B], true, { c: 'ink', lw: 2.2, f: 'blue', fa: 0.18 }); D.poly([A, Atr, Abr, B], true, { c: 'ink', lw: 2.2, f: 'blue', fa: 0.32 }); if (top + 0 > hy) { const T = isect(Atl, V2, Atr, V1); D.poly([A, Atl, T, Atr], true, { c: 'ink', lw: 2.2, f: 'blue', fa: 0.08 }); } else { const T = isect(Abl, V2, Abr, V1); D.poly([B, Abl, T, Abr], true, { c: 'ink', lw: 1.2, dash: [3, 3] }); } D.key(null); }
        else { const w = S * 3.4, F = [[cx - w / 2, top], [cx + w / 2, top], [cx + w / 2, top + h], [cx - w / 2, top + h]]; D.step(2); D.key('box'); D.poly(F, true, { c: 'ink', lw: 2.4, f: 'blue', fa: 0.25 }); D.key(null); D.step(3); D.key('guides'); F.forEach(p => D.line(p[0], p[1], V1[0], V1[1], { c: 'grey', lw: 0.9, dash: [4, 4] })); D.key(null); const k2 = 0.35, Bk = F.map(p => [p[0] + (V1[0] - p[0]) * k2, p[1] + (V1[1] - p[1]) * k2]);
          D.step(4); D.key('box'); [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(([i, j]) => { const face = [F[i], F[j], Bk[j], Bk[i]], vis = (i === 0 && top > hy) || (i === 2 && top + h < hy) || (i === 1 && cx < W / 2) || (i === 3 && cx > W / 2); if (vis) D.poly(face, true, { c: 'ink', lw: 2, f: 'blue', fa: 0.12 }); }); D.key(null); } }
      D.step(1); D.key('vp'); D.label(two ? 'VP1' : 'VP', V1[0], V1[1], { size: 0.66, c: 'red', dirs: [[0, -1], [1, -1], [-1, -1], [0, 1]], bg: true }); if (two) D.label('VP2', V2[0], V2[1], { size: 0.66, c: 'red', dirs: [[0, -1], [-1, -1], [0, 1]], bg: true }); D.key(null);
      D.step(0); D.foot(two ? '兩點透視：垂直線保持垂直，兩組水平邊分別消失到左右兩個消失點' : '一點透視：正面是正方形，深度方向的線全部集中到一個消失點', { size: 0.75, gap: 0.8 });
    }
  });

  /* ---------- shading ---------- */
  D_('shading', {
    subject: 'art', doc: '光影（素描五大調子）：給光源方向，球體或方塊的亮面、高光、中間調、明暗交界線、反光、投影位置由程式算出並用真實漸層畫出、逐項標示',
    props: { light: '光源方向角度（度，0＝右、90＝上；預設 135 左上）', form: "'sphere' 球（預設）｜'cube' 方塊", labels: 'false＝不標' },
    keys: "'高光'、'亮面'、'明暗交界線'、'反光'、'投影'",
    build(n, D, s) {
      const S = D.S, R = S * 4, la = num(s.light, 135) * Math.PI / 180, lx = Math.cos(la), ly = -Math.sin(la); n.sh = { R, lx, ly, cube: s.form === 'cube' };
      D.line(-R * 2.2, R, R * 2.6, R, { c: 'grey', lw: 1 }); D.circle(0, 0, R, { c: null }); D.arrow(lx * R * 2.1, ly * R * 2.1, lx * R * 1.35, ly * R * 1.35, { c: 'gold', lw: 2.4, head: 10 }); D.text('光源', lx * R * 2.3, ly * R * 2.3, { size: 0.75, c: 'gold' });
      if (s.labels !== false) { D.stage(); const L = [['高光', lx * R * 0.55, ly * R * 0.55], ['亮面', lx * R * 0.2, ly * R * 0.2 + R * 0.1], ['明暗交界線', -lx * R * 0.5, -ly * R * 0.5], ['反光', -lx * R * 0.8, -ly * R * 0.8], ['投影', -lx * R * 1.6, R * 1.05]];
        pk.leaderLabels(D, L.map(([t, x, y]) => ({ text: t, x, y, c: 'ink', key: t, side: x < 0 ? 'L' : 'R' })), -R * 2.3, R * 2.4, { size: 0.8 }); }
    },
    paint(n, pen) { const F = n.sh, ctx = pen.ctx, R = F.R; ctx.save(); ctx.translate(-F.lx * R * 1.6, R * 1.02); ctx.scale(1.4, 0.22); const g0 = ctx.createRadialGradient(0, 0, 0, 0, 0, R); g0.addColorStop(0, 'rgba(0,0,0,0.55)'); g0.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.fill(); ctx.restore();
      if (F.cube) { const s2 = R * 0.8; [[[-s2, -s2 * 0.4], [0, -s2], [s2, -s2 * 0.4], [0, s2 * 0.2]], [[-s2, -s2 * 0.4], [0, s2 * 0.2], [0, s2 * 1.2], [-s2, s2 * 0.6]], [[0, s2 * 0.2], [s2, -s2 * 0.4], [s2, s2 * 0.6], [0, s2 * 1.2]]].forEach((f, i) => { const nx = [0, -1, 1][i], ny = [-1, 0, 0][i], b = Math.max(0.12, (nx * F.lx + ny * F.ly) * 0.85 + 0.1); ctx.fillStyle = 'hsl(30,10%,' + (20 + b * 70) + '%)'; ctx.beginPath(); f.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); }); return; }
      const g = ctx.createRadialGradient(F.lx * R * 0.5, F.ly * R * 0.5, R * 0.05, -F.lx * R * 0.15, -F.ly * R * 0.15, R * 1.25); g.addColorStop(0, '#fbfaf7'); g.addColorStop(0.18, '#d9d5cc'); g.addColorStop(0.55, '#8d877c'); g.addColorStop(0.72, '#3d3a35'); g.addColorStop(0.86, '#57534c'); g.addColorStop(1, '#6e6a62'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.fill(); }
  });

  /* ---------- face ---------- */
  D_('face', {
    subject: 'art', doc: '人臉比例輔助線：正面（或側面）的眼睛在一半高度、眼距＝一個眼寬、鼻底與耳朵、嘴角對齊瞳孔等比例線由程式畫好；step 分段：1 外形 → 2 比例線 → 3 五官',
    props: { view: "'front' 正面（預設）｜'side' 側面", notes: 'false＝不寫比例說明' },
    keys: "'guides'、'eyes'、'nose'、'mouth'、'ears'",
    build(n, D, s) {
      const S = D.S, W = S * 7, H = S * 9.6, cx = 0, top = 0, eye = top + H / 2, nose = eye + H * 0.23, mouth = nose + H * 0.11, brow = eye - H * 0.07, hair = top + H * 0.12;
      D.step(1); D.key('head'); D.curve([[cx, top], [cx + W * 0.42, top + H * 0.08], [cx + W / 2, eye], [cx + W * 0.4, nose + H * 0.06], [cx + W * 0.18, top + H * 0.96], [cx, top + H], [cx - W * 0.18, top + H * 0.96], [cx - W * 0.4, nose + H * 0.06], [cx - W / 2, eye], [cx - W * 0.42, top + H * 0.08]], { c: 'ink', lw: 2.4 }, true); D.key(null);
      D.step(2); D.key('guides'); [[hair, '髮際線'], [brow, '眉毛'], [eye, '眼睛：在頭的一半'], [nose, '鼻底'], [mouth, '嘴']].forEach(([y, t], i) => { D.line(cx - W * 0.62, y, cx + W * 0.62, y, { c: i === 2 ? 'red' : 'blue', lw: 1, dash: [5, 4] }); if (s.notes !== false) D.text(t, i === 1 ? cx - W * 0.66 : cx + W * 0.66, y, { size: 0.66, ax: i === 1 ? 1 : 0, c: i === 2 ? 'red' : 'blue' }); }); D.line(cx, top - S * 0.3, cx, top + H + S * 0.3, { c: 'blue', lw: 1, dash: [5, 4] }); for (let k = -2; k <= 3; k++) { const x = cx - W / 2 + (k + 2) * W / 5; if (k > -2 && k < 3) D.line(x, eye - S * 0.5, x, eye + S * 0.5, { c: 'grey', lw: 0.8 }); } D.key(null);
      D.step(3); const ew = W / 5; D.key('eyes'); [-1, 1].forEach(sg => { const ex = cx + sg * ew; D.curve([[ex - ew * 0.48, eye], [ex, eye - ew * 0.28], [ex + ew * 0.48, eye], [ex, eye + ew * 0.2]], { c: 'ink', lw: 1.8 }, true); D.circle(ex, eye, ew * 0.16, { c: 'ink', lw: 1.2, f: 'ink', fa: 0.8 }); D.curve([[ex - ew * 0.55, brow + S * 0.1], [ex, brow - S * 0.25], [ex + ew * 0.55, brow]], { c: 'ink', lw: 2.4 }); }); D.key(null);
      D.key('nose'); D.curve([[cx - ew * 0.15, eye + S * 0.3], [cx - ew * 0.25, nose - S * 0.6], [cx - ew * 0.5, nose], [cx, nose + S * 0.15], [cx + ew * 0.5, nose]], { c: 'ink', lw: 1.6 }); D.key(null);
      D.key('mouth'); D.curve([[cx - ew, mouth], [cx, mouth + S * 0.25], [cx + ew, mouth]], { c: 'red', lw: 2.2 }); D.line(cx - ew, mouth - S * 1.2, cx - ew, mouth + S * 0.4, { c: 'grey', lw: 0.8, dash: [2, 3] }); D.key(null);
      D.key('ears'); [-1, 1].forEach(sg => D.curve([[cx + sg * W / 2, brow], [cx + sg * (W / 2 + ew * 0.45), (brow + nose) / 2], [cx + sg * W / 2 * 0.98, nose]], { c: 'ink', lw: 1.8 })); D.key(null);
      D.step(0); if (s.notes !== false) D.foot('眼距＝一個眼睛寬（臉寬約五個眼寬）；耳朵在眉毛到鼻底之間；嘴角對齊瞳孔', { size: 0.72, c: 'grey', gap: 0.7 });
    }
  });

  /* ---------- composition ---------- */
  D_('composition', {
    subject: 'art', doc: '構圖：三分法格線與四個交點、黃金螺旋、對角線、中心構圖；給主體位置時程式判斷是否落在強點附近',
    props: { kind: "'thirds' 三分法（預設）｜'golden' 黃金螺旋｜'diagonal' 對角線｜'center' 中心", subject: '主體位置 [x, y]（0–1）', ratio: '畫面比例（預設 1.5）' },
    keys: "'grid'、'subject'",
    build(n, D, s) {
      const S = D.S, rt = num(s.ratio, 1.5), W = S * 15, H = W / rt, kind = String(s.kind || 'thirds'); D.rect(0, 0, W, H, 0, { c: 'ink', lw: 2.4 });
      D.stage(); D.key('grid'); const pts = [];
      if (kind === 'thirds') { [1, 2].forEach(k => { D.line(W * k / 3, 0, W * k / 3, H, { c: 'blue', lw: 1.4 }); D.line(0, H * k / 3, W, H * k / 3, { c: 'blue', lw: 1.4 }); }); [1, 2].forEach(i => [1, 2].forEach(j => { pts.push([W * i / 3, H * j / 3]); D.circle(W * i / 3, H * j / 3, S * 0.3, { c: 'red', lw: 2 }); })); }
      if (kind === 'golden') { const phi = 1.618; let x = 0, y = 0, w = W, h = H; const sp = []; for (let k = 0; k < 7; k++) { const d = k % 4; let sq; if (d === 0) { sq = [x, y, h, h]; x += h; w -= h; } else if (d === 1) { sq = [x, y, w, w]; y += w; h -= w; } else if (d === 2) { sq = [x + w - h, y, h, h]; w -= h; } else { sq = [x, y + h - w, w, w]; h -= w; } if (sq[2] <= 1) break; D.rect(sq[0], sq[1], sq[2], sq[3], 0, { c: 'blue', lw: 1 }); const cx0 = [sq[0] + sq[2], sq[0], sq[0], sq[0] + sq[2]][d], cy0 = [sq[1] + sq[3], sq[1] + sq[3], sq[1], sq[1]][d], a0 = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][d]; for (let i = 0; i <= 12; i++) { const a = a0 + i / 12 * Math.PI / 2; sp.push([cx0 + sq[2] * Math.cos(a), cy0 + sq[3] * Math.sin(a)]); } } D.poly(sp, false, { c: 'gold', lw: 2.6 }); pts.push(sp[sp.length - 1]); void phi; }
      if (kind === 'diagonal') { D.line(0, 0, W, H, { c: 'blue', lw: 1.4 }); D.line(0, H, W, 0, { c: 'blue', lw: 1.4 }); D.line(0, 0, W * 0.5, H, { c: 'grey', lw: 0.8, dash: [4, 4] }); D.line(W, 0, W * 0.5, H, { c: 'grey', lw: 0.8, dash: [4, 4] }); pts.push([W / 2, H / 2]); }
      if (kind === 'center') { D.line(W / 2, 0, W / 2, H, { c: 'blue', lw: 1.2, dash: [5, 4] }); D.line(0, H / 2, W, H / 2, { c: 'blue', lw: 1.2, dash: [5, 4] }); D.circle(W / 2, H / 2, H * 0.25, { c: 'red', lw: 1.6 }); pts.push([W / 2, H / 2]); }
      D.key(null);
      if (Array.isArray(s.subject)) { D.stage(); D.key('subject'); const p = [num(s.subject[0], 0.5) * W, num(s.subject[1], 0.5) * H]; D.circle(p[0], p[1], S * 0.6, { c: 'green', lw: 2.4, f: 'green', fa: 0.4 }); D.key(null); const dmin = Math.min(...pts.map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))) / W; D.foot(dmin < 0.06 ? '主體落在強點上 → 畫面有重心又不呆板' : '主體離強點有點遠，試著移到紅圈附近', { size: 0.78, c: dmin < 0.06 ? 'green' : 'red', gap: 0.7 }); }
      D.foot({ thirds: '三分法：主體放在線上或四個交點（強點），地平線放上或下三分之一', golden: '黃金螺旋：視線沿螺旋收到中心，主體放在螺旋收束處', diagonal: '對角線構圖：有動感與延伸感', center: '中心構圖：穩定、對稱、有儀式感' }[kind] || '', { size: 0.75, c: 'grey', gap: Array.isArray(s.subject) ? 0.25 : 0.7 });
    }
  });

  /* ---------- 音樂：音名工具 ---------- */
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, LET = 'CDEFGAB';
  const parseN = t => { const m = String(t).trim().match(/^([A-Ga-g])([#b♯♭x]*)(-?\d)?$/); if (!m) return null; const L = m[1].toUpperCase(), acc = m[2].replace(/♯/g, '#').replace(/♭/g, 'b'), oct = m[3] != null ? +m[3] : 4; const sh = [...acc].reduce((a, c) => a + (c === '#' ? 1 : c === 'b' ? -1 : c === 'x' ? 2 : 0), 0); return { L, acc, oct, midi: 12 * (oct + 1) + STEP[L] + sh, dia: oct * 7 + LET.indexOf(L) }; };
  const CHORD = { major: [0, 4, 7], minor: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus4: [0, 5, 7], sus2: [0, 2, 7] }, SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], pentatonic: [0, 2, 4, 7, 9], blues: [0, 3, 5, 6, 7, 10], chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
  const CZ = { major: '大三和弦', minor: '小三和弦', dim: '減三和弦', aug: '增三和弦', '7': '屬七和弦', maj7: '大七和弦', m7: '小七和弦', sus4: '掛四和弦', sus2: '掛二和弦' }, SZ = { major: '大調音階', minor: '自然小調音階', harmonic: '和聲小調音階', pentatonic: '五聲音階', blues: '藍調音階', chromatic: '半音階' };
  const IV = ['完全一度', '小二度', '大二度', '小三度', '大三度', '完全四度', '增四／減五度', '完全五度', '小六度', '大六度', '小七度', '大七度', '完全八度'];
  /* 依音程推出正確拼法（字母依級數前進） */
  function spell(root, semis, degs) { const r = parseN(root) || parseN('C4'); return semis.map((sm, i) => { const d = degs ? degs[i] : i * 2; const li = (LET.indexOf(r.L) + d) % 7, L = LET[li], oct = r.oct + Math.floor((LET.indexOf(r.L) + d) / 7), base = 12 * (oct + 1) + STEP[L], want = r.midi + sm, diff = want - base; const acc = diff === 0 ? '' : diff === 1 ? '#' : diff === -1 ? 'b' : diff === 2 ? 'x' : diff === -2 ? 'bb' : ''; return L + acc + oct; }); }
  const chordOf = (name) => { const m = String(name).trim().match(/^([A-Ga-g][#b♯♭]?)\s*(major|minor|maj7|m7|dim|aug|sus4|sus2|7|m|大|小)?/i); if (!m) return null; let q = (m[2] || 'major').toLowerCase(); if (q === 'm' || q === '小') q = 'minor'; if (q === '大') q = 'major'; const root = m[1][0].toUpperCase() + m[1].slice(1).replace('♯', '#').replace('♭', 'b') + '4', degs = { major: [0, 2, 4], minor: [0, 2, 4], dim: [0, 2, 4], aug: [0, 2, 4], '7': [0, 2, 4, 6], maj7: [0, 2, 4, 6], m7: [0, 2, 4, 6], sus4: [0, 3, 4], sus2: [0, 1, 4] }[q]; return { notes: spell(root, CHORD[q], degs), q, root: m[1] }; };
  const scaleOf = (name) => { const m = String(name).trim().match(/^([A-Ga-g][#b♯♭]?)\s*(major|minor|harmonic|pentatonic|blues|chromatic|大調|小調)?/i); if (!m) return null; let q = (m[2] || 'major').toLowerCase(); if (q === '大調') q = 'major'; if (q === '小調') q = 'minor'; const root = m[1][0].toUpperCase() + m[1].slice(1) + '4', sm = SCALE[q].concat([12]), degs = q === 'major' || q === 'minor' || q === 'harmonic' ? [0, 1, 2, 3, 4, 5, 6, 7] : q === 'pentatonic' ? [0, 1, 2, 4, 5, 7] : null; return { notes: degs ? spell(root, sm, degs) : sm.map(x => { const mm = parseN(root).midi + x, nn = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][mm % 12]; return nn + (Math.floor(mm / 12) - 1); }), q, root: m[1] }; };
  K.pk.music = { parseN, chordOf, scaleOf, spell };

  /* ---------- staff ---------- */
  D_('staff', {
    subject: 'music', doc: '五線譜：給音名（C4、F#5、Bb3…）或和弦／音階名稱，音符位置、加線、升降記號由程式算；chord:true 疊成和弦；可標音名與唱名',
    props: { notes: "['C4','E4','G4'] 或 chord:'C major' 或 scale:'G major'", clef: "'treble' 高音譜號（預設）｜'bass' 低音", stack: 'true＝疊成和弦（同時發聲）', names: "'letter' 音名（預設）｜'solfege' 唱名｜false" },
    keys: '音名',
    build(n, D, s) {
      const S = D.S, gap = S * 0.85, bass = s.clef === 'bass'; let notes = arr(s.notes).map(String), title = '';
      if (s.chord) { const c = chordOf(s.chord); if (c) { notes = c.notes; title = c.root + ' ' + CZ[c.q]; } } if (s.scale) { const c = scaleOf(s.scale); if (c) { notes = c.notes; title = c.root + ' ' + SZ[c.q]; } }
      if (!notes.length) notes = ['C4', 'D4', 'E4', 'F4', 'G4']; const P = notes.map(parseN).filter(Boolean).slice(0, 16), ref = bass ? parseN('G2').dia : parseN('E4').dia, stack = !!(s.stack || s.chord);
      const Wd = stack ? S * 6 : S * (3 + P.length * 2.2); for (let i = 0; i < 5; i++) D.line(0, -i * gap, Wd, -i * gap, { c: 'ink', lw: 1.2 });
      D.text(bass ? '𝄢' : '𝄞', S * 0.9, -gap * (bass ? 3 : 1.6), { size: bass ? 2.8 : 4.2, c: 'ink', solo: true }); D.text(bass ? '低音譜號' : '高音譜號', S * 0.9, -gap * 4 - S * 1.2, { size: 0.58, ay: 1, c: 'grey' });
      D.stage(); const SOL = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
      P.forEach((p, i) => { const pos = p.dia - ref, y = -pos * gap / 2, x = stack ? S * 3.6 + (i > 0 && P[i].dia - P[i - 1].dia === 1 && i % 2 ? S * 1.0 : 0) : S * 3.4 + i * S * 2.2; D.key(p.L + p.acc + p.oct);
        for (let l = (pos < 0 ? -2 : 10); pos < 0 ? l >= pos : l <= pos; l += pos < 0 ? -2 : 2) D.line(x - S * 0.75, -l * gap / 2, x + S * 0.75, -l * gap / 2, { c: 'ink', lw: 1.2 });
        D.ellipse(x, y, gap * 0.62, gap * 0.45, { c: 'ink', lw: 1.6, f: 'ink', fa: 0.9 }); if (!stack) D.line(x + (pos < 4 ? gap * 0.58 : -gap * 0.58), y, x + (pos < 4 ? gap * 0.58 : -gap * 0.58), y + (pos < 4 ? -1 : 1) * gap * 3.2, { c: 'ink', lw: 1.4 });
        if (p.acc) D.text(p.acc.replace(/#/g, '♯').replace(/bb/, '𝄫').replace(/b/g, '♭').replace('x', '𝄪'), x - gap * 1.3, y, { size: 1.2, c: 'red', solo: true });
        if (s.names !== false && !stack) D.text(s.names === 'solfege' ? SOL[p.L] + (p.acc ? p.acc.replace('#', '♯').replace('b', '♭') : '') : p.L + p.acc.replace('#', '♯').replace('b', '♭') + p.oct, x, gap * 2.0, { size: 0.68, ay: 0, c: 'blue' }); D.key(null); });
      if (stack && s.names !== false) D.text(P.map(p => p.L + p.acc.replace('#', '♯').replace('b', '♭')).join(' – '), S * 3.6, gap * 2.0, { size: 0.75, ay: 0, c: 'blue' });
      if (title) D.foot(title + (stack ? '：' + P.map((p, i) => i ? IV[(p.midi - P[0].midi) % 12] : '根音').join('、') : ''), { size: 0.78, gap: 0.6 });
    }
  });

  /* ---------- keyboard ---------- */
  D_('keyboard', {
    subject: 'music', doc: '鋼琴鍵盤：給和弦（C major、Am7、G7…）或音階（D minor、A pentatonic…）或直接給音，組成音由程式算出並在琴鍵上標色、寫出音名與音程（全音／半音）',
    props: { chord: "'C major'、'Am'、'G7'", scale: "'D major'、'A minor'", notes: "['C4','E4','G4']", octaves: '顯示幾個八度（預設 2）', from: "起始音 'C4'" },
    keys: '音名',
    build(n, D, s) {
      const S = D.S; let notes = arr(s.notes).map(String), title = ''; if (s.chord) { const c = chordOf(s.chord); if (c) { notes = c.notes; title = c.root + ' ' + CZ[c.q]; } } if (s.scale) { const c = scaleOf(s.scale); if (c) { notes = c.notes; title = c.root + ' ' + SZ[c.q]; } }
      const P = notes.map(parseN).filter(Boolean), lo = parseN(s.from || 'C4'), start = lo.midi - (lo.midi % 12); if (P.length) { let sh = 0; while (P[0].midi + sh >= start + 12) sh -= 12; while (P[0].midi + sh < start) sh += 12; P.forEach(p => { p.midi += sh; p.oct += sh / 12; }); } const need = P.length ? Math.ceil((Math.max(...P.map(p => p.midi)) - start + 1) / 12) : 1, oc = Math.max(need, Math.min(3, num(s.octaves, Math.max(2, need)))), on = new Set(P.map(p => p.midi)), ww = S * 1.3, wh = S * 6, bw = ww * 0.62, bh = wh * 0.62;
      const white = [0, 2, 4, 5, 7, 9, 11], xs = {}; let x = 0; for (let o = 0; o < oc; o++) white.forEach(w => { xs[start + o * 12 + w] = x; x += ww; }); xs[start + oc * 12] = x; x += ww;
      Object.keys(xs).forEach(m => { const hit = on.has(+m); D.key(String(m)); D.rect(xs[m], 0, ww, wh, 3, { c: 'ink', lw: 1.2, f: hit ? 'blue' : null, fa: 0.55 }); D.key(null); });
      for (let o = 0; o < oc; o++) [1, 3, 6, 8, 10].forEach(b => { const m = start + o * 12 + b, xw = xs[m - 1] + ww - bw / 2, hit = on.has(m); D.rect(xw, 0, bw, bh, 2, { c: 'ink', lw: 1.2, f: hit ? 'red' : 'ink', fa: hit ? 0.9 : 0.85 }); });
      D.stage(); const NN = m => { const p = P.find(q => q.midi === m); return p ? p.L + p.acc.replace('#', '♯').replace('b', '♭') : ''; };
      P.forEach((p, i) => { const isB = [1, 3, 6, 8, 10].includes(p.midi % 12), xx = isB ? xs[p.midi - 1] + ww : (xs[p.midi] == null ? null : xs[p.midi] + ww / 2); if (xx == null) return; D.text(NN(p.midi), xx, isB ? bh + S * 0.5 : wh - S * 0.9, { size: 0.7, weight: 700, c: isB ? 'red' : 'blue', bg: isB }); if (i) { const d = p.midi - P[i - 1].midi; if (s.scale) D.text(d === 1 ? '半' : d === 2 ? '全' : d === 3 ? '一全半' : String(d), (xx + (P[i - 1].midi % 12 === 1 || [1, 3, 6, 8, 10].includes(P[i - 1].midi % 12) ? xs[P[i - 1].midi - 1] + ww : xs[P[i - 1].midi] + ww / 2)) / 2, wh + S * 0.5, { size: 0.62, ay: 0, c: d === 1 ? 'red' : 'grey' }); } });
      if (title) D.foot(title + '：' + P.map(p => NN(p.midi)).join(' ') + (s.chord ? '（' + P.map((p, i) => i ? IV[(p.midi - P[0].midi) % 12] : '根音').join('、') + '）' : s.scale && /major|大調/.test(s.scale) ? '（全全半全全全半）' : s.scale && /minor|小調/.test(s.scale) && !/harmonic/.test(s.scale) ? '（全半全全半全全）' : ''), { size: 0.78, gap: s.scale ? 1.4 : 0.7 });
    }
  });

  /* ---------- fifths ---------- */
  const MAJ = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯/G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], MIN = ['a', 'e', 'b', 'f♯', 'c♯', 'g♯', 'd♯/e♭', 'b♭', 'f', 'c', 'g', 'd'], SIG = ['無', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯/6♭', '5♭', '4♭', '3♭', '2♭', '1♭'];
  D_('fifths', {
    subject: 'music', doc: '五度圈：12 個大調（外圈）與關係小調（內圈）、調號的升降記號數；給一個調時程式標出它的屬調、下屬調、關係小調',
    props: { key: "要強調的調 'G'", signatures: 'false＝不寫調號' },
    keys: '調名',
    build(n, D, s) {
      const S = D.S, R = S * 6, r = S * 3.9, k = s.key != null ? MAJ.findIndex(m => m.split('/')[0].replace('♯', '#').replace('♭', 'b') === String(s.key).replace('♯', '#').replace('♭', 'b')) : -1;
      D.circle(0, 0, R + S * 1.0, { c: 'grey', lw: 1.2 }); D.circle(0, 0, (R + r) / 2 - S * 0.25, { c: 'grey', lw: 0.8 }); D.circle(0, 0, r - S * 1.0, { c: 'grey', lw: 0.8 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI - Math.PI / 2, a2 = a + Math.PI / 12; D.line(Math.cos(a2) * (r - S * 1.0), Math.sin(a2) * (r - S * 1.0), Math.cos(a2) * (R + S * 1.0), Math.sin(a2) * (R + S * 1.0), { c: 'grey', lw: 0.8 }); }
      D.stage(); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI - Math.PI / 2, rel = k >= 0 && (i === k || i === (k + 1) % 12 || i === (k + 11) % 12), main = i === k; D.key(MAJ[i]); D.text(MAJ[i], R * Math.cos(a), R * Math.sin(a), { size: MAJ[i].length > 2 ? 0.75 : 1.1, weight: 700, c: main ? 'red' : rel ? 'blue' : 'ink', solo: true }); D.text(MIN[i], r * Math.cos(a), r * Math.sin(a), { size: 0.8, c: main ? 'red' : 'grey', solo: true }); if (s.signatures !== false) D.text(SIG[i], (R + S * 1.7) * Math.cos(a), (R + S * 1.5) * Math.sin(a), { size: 0.62, c: 'grey', solo: true }); D.key(null); }
      if (k >= 0) D.foot(MAJ[k] + ' 大調：屬調 ' + MAJ[(k + 1) % 12] + '（順時針）、下屬調 ' + MAJ[(k + 11) % 12] + '（逆時針）、關係小調 ' + MIN[k] + ' 小調；調號 ' + SIG[k], { size: 0.75, gap: 0.8 }); else D.foot('順時針每次升五度、多一個升記號；內圈是共用調號的關係小調', { size: 0.75, gap: 0.8 });
    }
  });

  /* ---------- rhythm ---------- */
  const DUR = { w: [4, '全音符'], h: [2, '二分音符'], q: [1, '四分音符'], e: [0.5, '八分音符'], s: [0.25, '十六分音符'], 'h.': [3, '附點二分'], 'q.': [1.5, '附點四分'], r: [1, '四分休止符'] };
  D_('rhythm', {
    subject: 'music', doc: '節奏：給一串音符時值（w 全、h 二分、q 四分、e 八分、s 十六分、加 . 附點、r 休止），程式依拍號分小節、畫出比例長度的格子與數拍（1 & 2 &），檢查每小節拍數',
    props: { notes: "['q','q','e','e','q', 'h','h']", time: "拍號 '4/4'（預設）", count: 'false＝不寫數拍' },
    keys: "'bar1'…",
    build(n, D, s) {
      const S = D.S, [tb, tu] = String(s.time || '4/4').split('/').map(Number), beats = tb * (4 / (tu || 4)), N = arr(s.notes || ['q', 'q', 'e', 'e', 'q', 'h', 'q', 'q']).map(String).filter(x => DUR[x]).slice(0, 32), bw = S * 2.2, rowH = S * 3.4, perRow = 2;
      let t = 0, bar = 0; const bars = [[]]; N.forEach(x => { const d = DUR[x][0]; if (t + d > beats + 1e-9) { bars.push([]); bar++; t = 0; } bars[bar].push([x, t, d]); t += d; if (Math.abs(t - beats) < 1e-9 && x !== N[N.length - 1]) { } });
      D.text(tb + '/' + tu, -S * 1.2, rowH * 0.3, { size: 1.1, weight: 700, c: 'ink' });
      bars.forEach((B, bi) => { const row = Math.floor(bi / perRow), col = bi % perRow, x0 = col * (beats * bw + S * 0.8), y0 = row * rowH, sum = B.reduce((a, q) => a + q[2], 0); D.stage(); D.key('bar' + (bi + 1)); D.rect(x0, y0, beats * bw, S * 1.2, 0, { c: Math.abs(sum - beats) < 1e-9 ? 'grey' : 'red', lw: 1.2 });
        B.forEach(([x, st, d], i) => { const rest = x === 'r', c = rest ? 'grey' : pk.col(['w', 'h', 'q', 'e', 's', 'h.', 'q.'].indexOf(x) + 1); D.rect(x0 + st * bw + 1.5, y0 + 1.5, d * bw - 3, S * 1.2 - 3, 3, { c, lw: 1.2, f: rest ? null : c, fa: 0.4, dash: rest ? [3, 3] : null }); if (d * bw > S * 1.2) D.text(rest ? '休' : DUR[x][1].replace('音符', ''), x0 + (st + d / 2) * bw, y0 + S * 0.6, { size: 0.55, solo: true }); });
        if (s.count !== false) for (let b = 0; b < beats; b += 0.5) D.text(b % 1 ? '&' : String(b + 1), x0 + (b + 0.25) * bw, y0 + S * 1.5, { size: 0.6, ay: 0, c: b % 1 ? 'grey' : 'ink', weight: b % 1 ? 400 : 700 });
        if (Math.abs(sum - beats) > 1e-9) D.text('只有 ' + fmt(sum, 2) + ' 拍', x0 + beats * bw / 2, y0 - S * 0.2, { size: 0.6, ay: 1, c: 'red' }); D.key(null); });
      D.foot('每格寬度＝拍數；四分音符＝1 拍、八分音符＝半拍', { size: 0.7, c: 'grey', gap: 0.6 });
    }
  });
})(Kinema);
