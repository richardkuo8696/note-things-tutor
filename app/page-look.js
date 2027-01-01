/* 筆記的紙跟著外觀（12/28 Richard：黑板模式沒有適配得很好）。
   根因：不管選哪種外觀，畫面上最大的一塊——筆記紙——永遠是同一張白紙，黑板、深夜藍只是白紙外面的一圈框。
   做法：只換「畫在螢幕上」的顏色，存檔的內容一個字都不改。換回白金就是原本的白紙。
   ・只換沒有特別選過顏色的紙（白、米白、淺灰）。自己挑了黃紙、黑紙的照舊；有 PDF、照片底圖的頁面照舊是白的。
   ・深色紙上，太暗的墨水用引擎本來就有的規則（le）顯示成淺色。筆跡只換顏色，粗細、邊緣、壓力每種外觀都一樣；粉筆質感只用在標題、框線、按鍵，不可以加在寫的字上。
   ・匯出、給 AI 看、存進檔案的縮圖一律用原本的白紙（引擎 Gn、qn、Xn 畫圖時 raw＋1）。
   ・引擎的接點在 app/build.py「app 紙跟外觀」；要在引擎之前載入。
   外觀面板的「紙跟著外觀」可以關，每種外觀各記各的（nt_page）。黑金預設不換：深色很多人只是晚上用，紙要白的。 */
(() => {
  'use strict';
  const SKIN = {
    chalk: { color: '#294035', lineColor: '#eaf2e4', lineOpacity: .115 },
    midnight: { color: '#0d1631', lineColor: '#7fcfff', lineOpacity: .17 },
    paper: { color: '#fbf4e2', lineColor: '#8a6632', lineOpacity: .2 },
    dark: { color: '#191815', lineColor: '#e6cf9c', lineOpacity: .13 }
  }, DEF = { chalk: 1, midnight: 1, paper: 1, dark: 0 };
  const own = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem('nt_page') || '{}')); } catch (e) { return DEF; } };
  const kind = () => { let P = null; try { P = parent.__v5PalNow && parent.__v5PalNow(); } catch (e) {} if (!P) { try { const L = JSON.parse(localStorage.getItem('nq:look') || '{}'); P = { id: L.auto === 'daynight' ? '' : L.style || '' }; } catch (e) { P = {}; } }
return SKIN[P.id] && P.id !== 'dark' ? P.id : P.id !== 'custom' && P.dark ? 'dark' : ''; };
  let k = '', S = null, n = 0; const memo = new WeakMap(), cm = new Map();
  const set = () => { const q = kind(), z = q && own()[q] ? q : ''; if (z === k) return false; k = z; S = SKIN[z] || null; n++; return true; };
  const hex = c => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c || ''); return m && m.slice(1).map(h => parseInt(h, 16)); }, lum = v => { const [r, g, b] = v.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const plain = c => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c || ''); if (!m) return false; const v = m.slice(1).map(h => parseInt(h, 16)); return Math.min(...v) >= 232 && Math.max(...v) - Math.min(...v) <= 12; };
  /* 一張紙一個結果，同一張紙每一格都問，不要每次做新的 */
  function view(p) { if (!S || api.raw || !p || p.skin || !plain(p.color)) return p; let m = memo.get(p); if (!m || m.n !== n) memo.set(p, m = { n, v: { ...p, color: S.color, lineColor: S.lineColor, lineOpacity: Math.min(.4, S.lineOpacity * Math.max(.6, (p.lineOpacity ?? .26) / .26)), skin: k } }); return m.v; }
  /* 擦過的板面：很小的一張圖放大，一頁只多貼一次 */
  let sm = null; const smear = () => { if (sm) return sm; const A = document.createElement('canvas'); A.width = 240; A.height = 330; const x = A.getContext('2d'); let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647; x.lineCap = 'round';
    /* 板擦一次擦過去是一束平行的細痕，不是一團霧 */
    for (let i = 0; i < 15; i++) { const y = 10 + r() * 310, a = r() * 130 - 20, w = 90 + r() * 130, b = r() * 10 - 5, tl = r() * 14 - 7, lt = r() < .75; for (let j = 0; j < 22; j++) { x.strokeStyle = lt ? `rgba(236,246,232,${(.004 + r() * .017).toFixed(4)})` : `rgba(8,18,12,${(.01 + r() * .02).toFixed(4)})`; x.lineWidth = 1.5 + r() * 3; const o = j * 1.5 - 16, e = r() * 16; x.beginPath(); x.moveTo(a + e, y + o); x.quadraticCurveTo(a + w / 2, y + o + b, a + w - e, y + o + tl); x.stroke(); } }
    const c = document.createElement('canvas'); c.width = 120; c.height = 165; c.getContext('2d').drawImage(A, 0, 0, 120, 165); return sm = c; };
  const api = window.__ntPage = {
    raw: 0, view, now: () => k,
    ink: g => g ? g.background ? g.paper.color : view(window.__nqPaperView ? window.__nqPaperView(g.paper) : g.paper).color : '#ffffff',   /* 這一頁的筆跡要當成寫在什麼顏色上 */
    /* 深色紙上顏色太暗的墨水調亮到剛好看得清楚（對比 4；再高紅色會變成粉紅），夠清楚的一點都不動。只改顏色：粗細、邊緣、壓力和白紙上完全一樣 */
    col: (c, on) => { if (!S || on !== S.color || k === 'paper') return c; const id = c + on; let v = cm.get(id); if (!v) { const m = hex(c); v = c; if (m) { const b = lum(hex(on)); for (let t = 0; t <= 1; t += .04) { const q = m.map(x => Math.round(x + (255 - x) * t)); if ((lum(q) + .05) / (b + .05) >= 4) { v = t ? '#' + q.map(x => x.toString(16).padStart(2, '0')).join('') : c; break; } } } cm.set(id, v); } return v; },
    tex: (g, w, h, p) => { if (p && p.skin === 'chalk') { g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(smear(), 0, 0, w, h); g.restore(); } },
    /* 工具列、筆面板上代表墨水的東西（線、色點、預覽）：一律是寫在現在這張紙上真正看到的顏色，不管介面是深是淺（12/30 22:12 Richard）。
       外面不加任何框線，和玻璃顏色接近也不加（1/1 16:53 Richard：「不用再特別加上那個白框線框住」） */
    paper: () => { try { const e = window.__hnqEditor(); return api.ink(e.doc.pages[e.pageIndex]); } catch (x) { return S ? S.color : '#ffffff'; } },
    show: c => { try { return window.__ntInk ? window.__ntInk(c, api.paper()) : c; } catch (x) { return c; } },
    near: c => { const m = hex(c), v = m ? lum(m) : .3; return v < .14 ? 'd' : v > .42 ? 'l' : ''; },   /* 很深 'd'、很淺 'l'：筆刷面板的筆跡預覽墊紙用 */
    /* 貼在頁面上的圖（題目的附圖多半是透明底、黑線）：深色紙上先墊一塊原本的紙 */
    pad: (g, p, x, y, w, h) => { if (!p || !p.skin || p.skin === 'paper') return; g.save(); g.fillStyle = '#fcfaf5'; g.beginPath(); g.roundRect(x, y, w, h, 6); g.fill(); g.restore(); },
    /* 外觀換了：清掉引擎存的整頁圖，重畫 */
    sync: ed => { if (!set()) return false; try { if (ed) { ed.__pc && ed.__pc.clear(); ed.r && ed.r.__pc && ed.r.__pc.clear(); ed.markDirty('paper'); ed.markDirty('ink'); } } catch (e) {} return true; }
  };
  set();
})();
