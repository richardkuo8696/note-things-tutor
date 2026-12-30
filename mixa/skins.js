/* 各科的質感（Richard 12/30：電學、電路、電磁可以有特殊質感，地理也可以；不要多、不要怪，美觀為主，不可以卡、不可以上不了課）
   寫法：在原本的圖加一個欄位 skin，其他都不用改
     circuit  skin:"board"   電路板：深綠板子、銅色走線、銲點
     plot     skin:"scope"   示波器：深色螢幕、有一點光的波形
     map      skin:"atlas"   老地圖集：紙的底、沿著海岸一圈一圈的水線
   什麼時候用：一節裡挑一張最重要的圖用，不要整堂都用。純數學的函數圖不要用 scope。
   做法：圖照原本畫好之後只換顏色、墊一張底，不改任何座標、長度、文字，所以圖的正確性不受影響。
   順不順：底和光都是靜態的（光是多描一條寬的淡線，不是模糊濾鏡），沒有新增動畫。
   五種外觀下都一樣（根節點是 artc，dark.js、look.js 不會再換色）。檢查：node mixa/test/paper.js */
(function () {
  if (!window.SB || !SB.R) return;
  const NS = 'http://www.w3.org/2000/svg', R = SB.R; let uid = 0;
  const el = (t, a, p, first) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) first ? p.insertBefore(e, p.firstChild) : p.appendChild(e); return e; };
  const svgOf = n => !n ? null : n.tagName === 'svg' ? n : null;
  const lum = c => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c || ''); if (!m) return null; const h = m[1].length === 3 ? [...m[1]].map(x => x + x).join('') : m[1], q = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); return { L: (q[0] * .3 + q[1] * .59 + q[2] * .11) / 255, s: (Math.max(...q) - Math.min(...q)) / 255 }; };
  /* 深底上的顏色：灰階換成淺色，彩色保留色系只調亮（老師說「藍色那條」，還是藍色） */
  const lift = c => { try { return window.__dark && __dark.conv ? __dark.conv(c, 't') : c; } catch (e) { return c; } };
  const box = sv => { const h = document.createElement('div'), pa = sv.parentNode, nx = sv.nextSibling; h.style.cssText = 'position:absolute;left:-9999px;top:0;width:900px;height:600px;visibility:hidden'; document.body.appendChild(h); h.appendChild(sv); let b = null; try { b = sv.getBBox(); } catch (e) { } if (pa) pa.insertBefore(sv, nx); else sv.remove(); h.remove(); return b && b.width > 10 && b.height > 10 ? b : null; };
  const recolor = (root, pick) => { for (const e of [root, ...root.querySelectorAll('*')]) { if (e.closest('defs,mask,clipPath')) continue; const tx = /^(text|tspan)$/i.test(e.tagName); for (const a of ['fill', 'stroke']) { const v = e.getAttribute(a); if (!v || v === 'none' || v[0] === 'u') continue; const q = lum(v); if (!q) continue; const n = pick(q, a, tx, v, e); if (n) e.setAttribute(a, n); } } };
  const frame = (sv, b, px, py) => { const x = b.x - px, y = b.y - py, w = b.width + px * 2, h = b.height + py * 2; sv.setAttribute('data-fixed', [x, y, w, h].map(v => v.toFixed(1)).join(' ')); sv.classList.add('artc');  };

  /* 底是 svg 自己的背景，不是圖裡的一塊：進場時底一定先在，不會先看到白底上的淺色線 */
  const back = (sv, bg) => { sv.style.background = bg; sv.style.borderRadius = '14px'; sv.style.boxShadow = 'inset 0 0 0 1.2px rgba(255,255,255,.15)'; };

  /* ---- 電路板 ---- */
  function board(sv) { const b = box(sv); if (!b) return sv; frame(sv, b, 46, 38); const CU = '#e6a868', INK = '#f5f0e1';
    recolor(sv, (q, a, tx, v, e) => { const fl = e.closest('[data-k=cflow]'); if (fl) return a === 'stroke' && q.L > .97 ? '#14493c' : q.s > .2 ? '#ffd873' : null; if (tx) return a === 'stroke' ? '#14493c' : q.s > .2 ? lift(v) : q.L < .25 ? INK : '#b6d2c4'; if (q.s > .2) return lift(v); if (q.L > .9) return '#14493c'; return /^(cw|cd):/.test(e.getAttribute('data-k') || '') ? CU : INK; });
    const hole = (x, y) => `radial-gradient(circle at ${x} ${y},#0b2a23 5px,#c98f55 5.6px,#c98f55 7.6px,transparent 8.3px)`; back(sv, [hole('16px', '16px'), hole('calc(100% - 16px)', '16px'), hole('16px', 'calc(100% - 16px)'), hole('calc(100% - 16px)', 'calc(100% - 16px)'), 'linear-gradient(160deg,#1b5a4a,#103c32)'].join(','));
    /* 元件兩端的導線也是銅線：第一條路徑就是引線 */ sv.querySelectorAll('[data-k^="ck:"]').forEach(c => { const p = c.querySelector('path'); if (p && /^M-?[\d.]+,0 H/.test(p.getAttribute('d') || '') && p.getAttribute('stroke') === INK) p.setAttribute('stroke', CU); });
    sv.querySelectorAll('[data-k^="cw:"]').forEach(w => { w.setAttribute('stroke-width', +(w.getAttribute('stroke-width') || 2.4) * 1.25); });
    sv.querySelectorAll('circle[data-k^="cd:"]').forEach(c => { c.setAttribute('fill', '#f1e9d6'); c.setAttribute('stroke', CU); c.setAttribute('stroke-width', 2.4); });
    return sv; }

  /* ---- 示波器 ---- */
  function scope(sv) { const b = box(sv); if (!b) return sv; frame(sv, b, 24, 18); const BG = '#0f2529', INK = '#e6f1ee';
    recolor(sv, (q, a, tx, v, e) => { if (e.closest('[data-k=grid]')) { e.setAttribute('data-noink', 1); return '#2b4c50'; } if (a === 'stroke' && tx) return BG; if (q.s > .2) return lift(v); if (tx) return q.L < .2 ? INK : '#b3c9c7'; return q.L > .9 ? BG : q.L > .55 ? '#6f8f90' : '#9db7b6'; });
    back(sv, 'radial-gradient(ellipse 80% 80% at 50% 42%,#17383c,#0b1c20)');
    sv.querySelectorAll('[data-k^="curve:"] text').forEach(t => { t.setAttribute('data-noln', 1); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', BG); t.setAttribute('stroke-width', 5); t.setAttribute('stroke-linejoin', 'round'); });   /* 名字和線同色，不用再拉引線；描一圈底色，格線不會穿過字 */
    sv.querySelectorAll('[data-k^="curve:"] > path').forEach(p => { const w = +(p.getAttribute('stroke-width') || 3); if (p.getAttribute('fill') !== 'none' || w < 2.5) return; for (const [k, o] of [[3.6, .13], [2, .2]]) { const c = p.cloneNode(true); c.removeAttribute('data-pts'); c.removeAttribute('data-k'); c.removeAttribute('id'); c.setAttribute('stroke-width', w * k); c.setAttribute('stroke-opacity', o); c.setAttribute('data-noink', 1); p.parentNode.insertBefore(c, p); } });
    return sv; }

  /* 海岸線簡化：水線很寬，不需要原本那麼細的點；畫面外的整塊拿掉（世界地圖原本的線太長，描七次會卡） */
  const coast = (d, V) => { let o = '', n = 0; for (const sub of d.split('M')) { if (!sub) continue; const z = sub.match(/-?[\d.]+(?:e-?\d+)?/g); if (!z || z.length < 6) continue; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const P = []; let px = 1e9, py = 1e9; for (let i = 0; i + 1 < z.length; i += 2) { const x = Math.max(V[0] - 60, Math.min(V[2] + 60, +z[i])), y = Math.max(V[1] - 60, Math.min(V[3] + 60, +z[i + 1])); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (Math.abs(x - px) + Math.abs(y - py) >= 2.2) { P.push(x.toFixed(1) + ',' + y.toFixed(1)); px = x; py = y; } }
      if (P.length < 3 || x1 < V[0] - 20 || x0 > V[2] + 20 || y1 < V[1] - 20 || y0 > V[3] + 20) continue; o += 'M' + P.join('L') + 'Z'; n += P.length; } return o; };

  /* ---- 老地圖集 ---- */
  /* 畫底圖的那一段：海、水線、陸地、國界、紙紋、外框。整段丟到背景執行緒去畫，畫面不會停；不能用背景執行緒時才在原地畫 */
  function paint(c, o) { const { d, full, shape, V, world, S, LAND } = o, x = c.getContext('2d'), k = world ? .5 : 1, P = new Path2D(d), E = new Path2D(shape); x.scale(S, S); x.translate(-V[0], -V[1]); x.clip(E); x.fillStyle = '#bcd3cd'; x.fill(E); x.lineJoin = 'round';
    for (const [q, col] of [[22, '#a9c6c0'], [19.6, '#c3d8d2'], [11, '#98b9b3'], [8.4, '#d3e3dd'], [world ? 3.6 : 2.4, '#8a7048']]) { x.strokeStyle = col; x.lineWidth = q * k; x.stroke(P); } x.fillStyle = LAND; x.fill(P); x.strokeStyle = '#bfa982'; x.lineWidth = .9; x.lineJoin = 'bevel'; x.stroke(new Path2D(full));
    const t = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(128, 128) : Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), y = t.getContext('2d'), m = y.createImageData(128, 128); let r = 7; for (let i = 0; i < m.data.length; i += 4) { r = r * 16807 % 2147483647; const v = r / 2147483647; m.data[i] = v > .5 ? 255 : 90; m.data[i + 1] = v > .5 ? 250 : 66; m.data[i + 2] = v > .5 ? 235 : 40; m.data[i + 3] = Math.abs(v - .5) * 34; } y.putImageData(m, 0, 0); const pt = x.createPattern(t, 'repeat'); if (pt.setTransform) pt.setTransform(new DOMMatrix().scale(.75)); x.fillStyle = pt; x.fill(E); x.strokeStyle = '#8a7048'; x.lineWidth = 6; x.stroke(E); }
  let WK, WN = 0; const WQ = new Map(), worker = () => { if (WK !== undefined) return WK; WK = null; try { if (typeof OffscreenCanvas === 'function' && typeof Worker === 'function') { const u = URL.createObjectURL(new Blob([`${paint};onmessage=async e=>{const o=e.data;try{const c=new OffscreenCanvas(o.V[2]*o.S,o.V[3]*o.S);paint(c,o);postMessage({n:o.n,b:await c.convertToBlob({type:'image/webp',quality:.9})});}catch(x){postMessage({n:o.n});}}`], { type: 'text/javascript' })); WK = new Worker(u); const end = (n, b) => { const f = WQ.get(n); WQ.delete(n); f && f(b); }; WK.onmessage = e => end(e.data.n, e.data.b); WK.onerror = () => { WK = null; for (const n of [...WQ.keys()]) end(n); }; } } catch (e) { WK = null; } return WK; };
  const BK = new Map();
  async function bake(d, full, shape, V, world) { const key = V.join() + shape + full.length + full.slice(0, 200); if (BK.has(key)) return BK.get(key); const o = { d, full, shape, V, world, S: 1.7, LAND, n: ++WN }; let b = null;
    if (worker()) b = await new Promise(r => { WQ.set(o.n, r); setTimeout(() => { if (WQ.delete(o.n)) r(null); }, 4000); WK.postMessage(o); });
    if (!b) { const c = document.createElement('canvas'); c.width = V[2] * o.S; c.height = V[3] * o.S; paint(c, o); b = await new Promise(r => c.toBlob(r, 'image/webp', .9)); c.width = 0; }
    if (!b) return null; const u = URL.createObjectURL(b), im = new Image(); im.src = u; try { await im.decode(); } catch (e) { } BK.set(key, u); if (BK.size > 16) { const k0 = BK.keys().next().value; URL.revokeObjectURL(BK.get(k0)); BK.delete(k0); } return u; }
  const LAND = '#f3e7cb';
  async function atlas(sv) { const sea = sv.querySelector('[data-k="m:sea"]'), land = sv.querySelector('[data-k="m:land"]'); if (!sea || !land) return sv; const V = (sv.getAttribute('data-fixed') || '').split(' ').map(Number); if (V.length !== 4 || !V.every(isFinite)) return sv;
    let d = ''; const plain = [...land.querySelectorAll('path')].filter(p => { d += p.getAttribute('d') || ''; return !p.getAttribute('data-k'); }), world = sea.tagName !== 'rect', q = k => +sea.getAttribute(k) || 0, r = q('rx'), shape = world ? sea.getAttribute('d') : `M${q('x') + r} ${q('y')}h${q('width') - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${q('height') - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - q('width')}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - q('height')}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
    const u = shape && await bake(coast(d, [V[0], V[1], V[0] + V[2], V[1] + V[3]]), d, shape, V, world); if (!u) return sv;
    sv.classList.add('artc'); el('image', { href: u, x: V[0], y: V[1], width: V[2], height: V[3], preserveAspectRatio: 'none', 'data-noink': 1, 'pointer-events': 'none' }, sv, 1); sea.setAttribute('fill', '#bcd3cd'); sea.setAttribute('fill-opacity', 0); sea.setAttribute('stroke', 'none'); plain.forEach(p => p.remove());   /* 沒亮起來的國家已經在底圖裡：換範圍時不會扭來扭去，平板也少畫兩百條線 */
    const vk = V.join() + '|' + (sv.getAttribute('data-view') || (world ? 'world' : '')); let hv = 7; for (const c of vk) hv = (hv * 31 + c.charCodeAt(0)) % 99991;
    /* 換了地圖範圍：地點和路線跟著整張圖一起淡入，不要從舊地圖的位置飄過去（會有半秒標在海上）；年代換了也直接換，不要滾數字，中間會冒出錯的年代 */
    sv.querySelectorAll('[data-k^="rtl:"]').forEach(e => e.setAttribute('data-k', e.getAttribute('data-k') + ':' + e.textContent)); sv.querySelectorAll('[data-k]').forEach(e => { const k = e.getAttribute('data-k'); if (!/^(m:|skin)/.test(k)) e.setAttribute('data-k', k + '@' + hv); });
    const gr = sv.querySelector('[data-k="m:grat"]'); if (gr) gr.setAttribute('opacity', .4); /* 路線的白邊在深一點的海上會比路線先跑出來，壓淡 */ sv.querySelectorAll('[data-k="m:routes"] > path[stroke="#fff"]').forEach(e => e.setAttribute('opacity', .16)); sv.querySelectorAll('[data-k^="anc:"]').forEach(e => e.setAttribute('opacity', 1));
    /* 淡淡的小地名在紙色上會看不清：加深、描一圈紙色 */ sv.querySelectorAll('text').forEach(t => { if (/^#(fff|ffffff)$/i.test(t.getAttribute('stroke') || '')) t.setAttribute('stroke', '#fffcf3'); /* 純白會被深色外觀換成深底 */ const q = lum(t.getAttribute('fill')); if (q && q.s < .2 && q.L > .42 && q.L < .8) { t.setAttribute('fill', '#66563a'); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', LAND); t.setAttribute('stroke-width', 3); t.setAttribute('stroke-linejoin', 'round'); } });
    return sv; }

  const SK = { circuit: [/board|pcb|電路板|板/i, board], plot: [/scope|示波/i, scope], map: [/atlas|老地圖|紙|地圖集/i, atlas] };
  for (const k of Object.keys(SK)) { const [re, f] = SK[k], r0 = R[k]; if (!r0) continue; R[k] = async p => { const n = await r0(p); if (p && !p.__part && p.skin && re.test(String(p.skin))) { const sv = svgOf(n); if (sv) try { await f(sv); sv.setAttribute('data-skin', k); } catch (e) { console.warn('skin', e); } } return n; }; if (SB.pname) SB.pname(k, ['skin']); }
})();
