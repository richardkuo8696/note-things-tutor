// 在頁面裡執行：找看得到的按鍵，並檢查外觀問題（被蓋住、出界、太小、字被切、對比太低、沒名字、互相重疊）
module.exports = function lint(o) {
  o = o || {}; const W = innerWidth, H = innerHeight, bad = [], items = [];
  const vis = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  const op = e => { let a = 1; for (; e && e.nodeType === 1; e = e.parentElement) a *= +getComputedStyle(e).opacity; return a; };
  const css = e => { if (e.id) return '#' + CSS.escape(e.id); const p = []; let n = e; while (n && n.nodeType === 1 && n !== document.body) { if (n.id) { p.unshift('#' + CSS.escape(n.id)); break; } let i = 1, s = n; while ((s = s.previousElementSibling)) i++; p.unshift(n.tagName.toLowerCase() + ':nth-child(' + i + ')'); n = n.parentElement; } return p.join('>'); };
  const name = e => (e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') && (document.getElementById(e.getAttribute('aria-labelledby')) || {}).textContent) || e.innerText || e.title || e.placeholder || (e.labels && e.labels[0] && e.labels[0].innerText) || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  const els = [...document.querySelectorAll('button,a[href],[role=button],[role=tab],[role=menuitem],[role=switch],input:not([type=hidden]),select,textarea,summary,label:has(input)')].filter(e => vis(e) && op(e) > .15);
  for (const e of els) {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (r.width < 2 || r.height < 2) continue;
    const on = r.right > 2 && r.bottom > 2 && r.left < W - 2 && r.top < H - 2; const k = { s: css(e), n: name(e), t: e.tagName.toLowerCase() + (e.type ? ':' + e.type : ''), r: [r.left, r.top, r.width, r.height].map(Math.round), on, dis: !!e.disabled, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    // 捲動區裡被裁掉的不算
    let clip = false; for (let p = e.parentElement; p; p = p.parentElement) { const c = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(c.overflowX + c.overflowY)) { const q = p.getBoundingClientRect(); if (r.left + r.width / 2 < q.left || r.left + r.width / 2 > q.right || r.top + r.height / 2 < q.top || r.top + r.height / 2 > q.bottom) { clip = true; break; } } }
    k.clip = clip; if (on && !clip) { const h = document.elementFromPoint(Math.min(W - 1, Math.max(0, k.x)), Math.min(H - 1, Math.max(0, k.y))); k.hit = !!h && (e.contains(h) || h.contains(e) && h !== document.body && h !== document.documentElement || !!(e.labels && [...e.labels].some(l => l.contains(h)))); if (!k.hit && cs.pointerEvents !== 'none') k.over = h ? css(h) : '-'; }
    items.push(k); if (!on || clip) continue;
    if (k.over) { let q = document.elementFromPoint(Math.min(W - 1, Math.max(0, k.x)), Math.min(H - 1, Math.max(0, k.y))); for (; q && q !== document.body; q = q.parentElement) { const b = q.getBoundingClientRect(); if (b.width * b.height > W * H * .8 || q.matches('[role=dialog],[role=menu],[aria-modal=true],dialog')) { k.over = ''; k.modal = 1; break; } } }
    const inl = e.tagName === 'A' || e.type === 'checkbox' || e.type === 'radio' || e.type === 'range';
    if (!k.n && e.type !== 'range') bad.push(['沒名字', k.s, '']);
    if (!inl && Math.min(r.width, r.height) < (o.min || 32)) if (e.tagName !== 'LABEL') bad.push(['太小', k.s, k.n + ' ' + k.r.slice(2).join('x')]);
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(['出界', k.s, k.n + ' ' + k.r.join(',')]);
    if (k.over) bad.push(['被蓋住', k.s, k.n + ' ← ' + k.over]);
  }
  const top = items.filter(i => i.on && !i.clip && i.hit);
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) { const a = top[i], b = top[j], A = document.querySelector(a.s), B = document.querySelector(b.s); if (!A || !B || A.contains(B) || B.contains(A)) continue;
    const w = Math.min(a.r[0] + a.r[2], b.r[0] + b.r[2]) - Math.max(a.r[0], b.r[0]), h = Math.min(a.r[1] + a.r[3], b.r[1] + b.r[3]) - Math.max(a.r[1], b.r[1]); if (w > 4 && h > 4) bad.push(['重疊', a.s, a.n + ' × ' + b.n + ' (' + b.s + ') ' + w + 'x' + h]); }
  // 文字：被切、對比
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const rgb = s => { const m = (s || '').match(/[\d.]+/g); if (!m) return null; if (/^color\(srgb /.test(s)) return [m[0] * 255, m[1] * 255, m[2] * 255, m[3] == null ? 1 : +m[3]];   /* color-mix 算出來的顏色是這種寫法；以前當作沒有底色，會拿後面那層去比 */
    if (!/^rgb/.test(s)) return null; return [+m[0], +m[1], +m[2], m[3] == null ? 1 : +m[3]]; };
  const bgOf = e => { const st = []; for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n); if (/gradient|url/.test(c.backgroundImage)) return null; const b = rgb(c.backgroundColor); if (b && b[3] > 0) { st.push(b); if (b[3] >= .99) break; } } if (!st.length) return null; let c = st.pop(); if (c[3] < .99) return null; while (st.length) { const t = st.pop(); c = [0, 1, 2].map(i => t[i] * t[3] + c[i] * (1 - t[3])); } return c; };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; const seen = new Set();
  while ((n = tw.nextNode())) { const t = n.data.trim(); if (!t) continue; const e = n.parentElement; if (!e || seen.has(e) || /^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(e.tagName) || !vis(e)) continue; seen.add(e); const a = op(e); if (a < .15) continue;
    const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (r.width < 2 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue; const cs = getComputedStyle(e);
    if (/undefined|NaN|\[object|\$\{|\\frac|null$/.test(t)) bad.push(['怪字', css(e), t.slice(0, 60)]);
    if (/^[^\w\s]*[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(t)) bad.push(['表情符號', css(e), t.slice(0, 20)]);
    if (parseFloat(cs.fontSize) < 11) bad.push(['字太小', css(e), t.slice(0, 20) + ' ' + cs.fontSize]);
    if (r.left < -2 || r.right > W + 2) { let sc = false; for (let p = e; p; p = p.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowX) && p !== document.body && p !== document.documentElement) { sc = true; break; } if (!sc) bad.push(['字出界', css(e), t.slice(0, 20)]); }
    if (e.scrollWidth > e.clientWidth + 2 && /hidden|clip/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis' && e.clientWidth > 0) bad.push(['字被切', css(e), t.slice(0, 30)]);
    if (e.scrollHeight > e.clientHeight + 4 && /hidden|clip/.test(cs.overflowY) && e.clientHeight > 0 && !+cs.webkitLineClamp) bad.push(['字被切高', css(e), t.slice(0, 30)]);
    const fg = rgb(cs.color), bg = bgOf(e); if (fg && bg && !e.closest('[disabled],:disabled')) { const al = fg[3] * a, c = [0, 1, 2].map(i => fg[i] * al + bg[i] * (1 - al)), l1 = lum(c), l2 = lum(bg), ct = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05); if (ct < (o.ct || 3)) bad.push(['對比低', css(e), t.slice(0, 20) + ' ' + ct.toFixed(2)]); } }
  if (document.documentElement.scrollWidth > W + 2 && getComputedStyle(document.documentElement).overflowX !== 'hidden' && getComputedStyle(document.body).overflowX !== 'hidden') bad.push(['整頁可橫捲', 'html', document.documentElement.scrollWidth + '>' + W]);
  return { items, bad };
};
