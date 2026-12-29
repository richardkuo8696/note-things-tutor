/* iPad：紙的畫布內容被系統弄丟時自己補畫（12/28）。
   iPad 的畫布是另一支系統程式（GPU 行程）在畫，記憶體不夠、App 退到背景或機器太慢時它會重來，已經送出的塗色會整塊不見。
   雲端模擬器第 31、33、44 次都遇到：引擎記得的桌面色是對的，紙也在，紙的四周卻是黑的；引擎以為已經畫好了，所以會一直黑到下一次捲動。
   做法：畫完停下來後看幾個點，該有顏色的地方是全黑或全透明，就換一張新的底重畫；回到 App 時一律重畫一次。
   只看一個點就要從顯示卡讀回來，所以先縮到自己的小畫布再讀，不直接讀紙的畫布（讀多了瀏覽器會把它改成慢的那種）。測試 app/test/heal.js。 */
(() => {
  if (!/NoteThingsIOS/.test(navigator.userAgent)) return;
  const D = document, ed = () => { try { return window.__hnqEditor && window.__hnqEditor(); } catch (e) { return null; } };
  const cv = D.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const at = (c, x, y) => { cx.clearRect(0, 0, 1, 1); cx.drawImage(c, Math.floor(x), Math.floor(y), 1, 1, 0, 0, 1, 1); return cx.getImageData(0, 0, 1, 1).data; };
  const dark = h => { const m = /^#([0-9a-f]{6})/i.exec(h || ''); if (!m) return true; const n = parseInt(m[1], 16); return (n >> 16) + (n >> 8 & 255) + (n & 255) < 24; };   /* 本來就接近全黑的顏色看不出來，不判斷 */
  const lost = d => d[3] < 8 || d[0] + d[1] + d[2] === 0;
  function broken(e) {
    const r = e.r, c = r.paper, k = r.dpr * e.cam.scale, pages = r.slots.map(s => [r.dpr * e.cam.x + s.x * k, r.dpr * e.cam.y + s.y * k, s.w * k, s.h * k, e.doc.pages[s.index]]), W = c.width, V = c.height; if (!W || !V) return false;
    /* 紙的外面：左右中間、四個角，沒被紙蓋到的點，有一個不見就算 */
    if (typeof e.desk === 'string' && e.desk !== 'transparent' && !dark(e.desk)) for (const [x, y] of [[2, V / 2], [W - 3, V / 2], [2, 2], [W - 3, 2], [2, V - 3], [W - 3, V - 3]]) if (!pages.some(p => x > p[0] - 4 && x < p[0] + p[2] + 4 && y > p[1] - 4 && y < p[1] + p[3] + 4) && lost(at(c, x, y))) return true;
    /* 紙上：看得到的那一段取四點，全部不見才算（講義圖片裡可能真的有黑色） */
    for (const [x, y, w, h, p] of pages) { const l = Math.max(0, x), t = Math.max(0, y), a = Math.min(W, x + w) - l, b = Math.min(V, y + h) - t; if (!p || a < 40 || b < 40 || dark(p.paper && p.paper.color)) continue; return [[.1, .1], [.9, .3], [.3, .9], [.7, .6]].every(([u, v]) => lost(at(c, l + a * u, t + b * v))); }
    return false;
  }
  function redraw(e) {
    const r = e.r; for (const c of [r.paper, r.ink, r.live]) c.width = c.width;   /* 換一張新的底，舊的可能已經不能用 */
    e.fillDesk(); if (e.__pc) { for (const q of e.__pc.values()) q.cv && q.cv.remove(); e.__pc.clear(); } for (const k of ['paper', 'ink', 'live']) e.markDirty(k);
  }
  let tm = 0, n = 0, E = null; const stat = window.__ntHeal = { fixed: 0, check: () => look() };
  const later = ms => { clearTimeout(tm); tm = setTimeout(look, ms); };
  function look() {
    const e = ed(); if (!e || D.hidden || !e.host.offsetWidth) return false; if (e.mode !== 'idle' || e.gestureCam || e.__glOn || e.raf) { later(700); return false; }
    let bad = false; try { bad = broken(e); } catch (x) { return false; }
    if (!bad) { n = 0; return false; } if (n >= 4) return true;   /* 補了四次還是不行就別再試，等下一次有變化 */
    stat.fixed++; redraw(e); later(600 * 2 ** n++); return true;
  }
  setInterval(() => { const e = ed(); if (!e || e === E) return; E = e; const f = e.r.drawPaper; e.r.drawPaper = function (...a) { const v = f.apply(this, a); later(900); return v; }; later(900); }, 500);
  const back = () => { if (D.hidden) return; const e = ed(); n = 0; if (e && e.mode === 'idle') redraw(e); later(900); };
  D.addEventListener('visibilitychange', back); addEventListener('pageshow', e => { if (e.persisted) back(); });
})();
