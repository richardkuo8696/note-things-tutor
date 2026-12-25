// 找「突然跳切」：整個 App 放慢十倍（計時器、逐格動畫、CSS 動畫一起慢），每個開關和換頁都逐格拍，
// 再用 cuts.py 找出「前一格還沒有、下一格整塊變掉、前後都沒有在動」的地方，並對照當下改了哪個元素。
// node app/test/cuts.js 輸出資料夾 [組別,組別…]   接著 python3 app/test/cuts.py 輸出資料夾
const { open, sleep } = require('./h'), S = require('./scenes'), fs = require('fs'), path = require('path');
const OUT = process.argv[2] || '/tmp/cuts', RATE = +process.env.RATE || .1, SPAN = 760;   /* SPAN：每個動作看幾毫秒（App 裡的時間） */
const CLOCK = `(() => { if (window.__slow) return; const P = performance, rn = P.now.bind(P), R = requestAnimationFrame.bind(window), ST = setTimeout.bind(window), CT = clearTimeout.bind(window), SI = setInterval.bind(window);
  let v0 = 0, r0 = 0, k = 1; const now = () => v0 + (rn() - r0) * k; P.now = now; window.requestAnimationFrame = f => R(() => f(now())); const Q = new Map(); let id = 1e6;
  const arm = (i, q) => { q.h = ST(() => { Q.delete(i); typeof q.f === 'function' ? q.f(...q.a) : 0; }, Math.max(0, (q.d - now()) / k)); };
  window.setTimeout = (f, d, ...a) => { const i = ++id, q = { f, a, d: now() + (+d || 0) }; Q.set(i, q); arm(i, q); return i; }; window.clearTimeout = i => { const q = Q.get(i); if (q) { CT(q.h); Q.delete(i); } else CT(i); };
  window.setInterval = (f, d, ...a) => SI(f, (+d || 0) / Math.max(k, .25), ...a);
  window.__slow = r => { const t = now(); r0 = rn(); v0 = t; k = r; for (const [i, q] of Q) { CT(q.h); arm(i, q); } };
  /* 這段時間誰被換掉、換 class、換 style */
  const nm = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).trim().split(/\\s+/).slice(0, 2).join('.')) + (e.getAttribute && e.getAttribute('aria-label') ? '[' + e.getAttribute('aria-label') + ']' : '');
  window.__log = []; let on = 0; window.__watch = v => { if (v) __log = []; on = v; };
  const go = () => new MutationObserver(ms => { if (!on) return; const t = now(), s = new Set(); for (const m of ms) { if (m.type === 'childList') { m.addedNodes.forEach(n => n.nodeType === 1 && s.add([n, '加入'])); m.removedNodes.forEach(n => n.nodeType === 1 && !n.dataset.nqGhost && s.add([m.target, '拿掉 ' + nm(n)])); } else s.add([m.target, m.attributeName]); }
    const dn = new Set(); for (const [e, w] of s) { if (dn.has(e) || __log.length > 900) continue; dn.add(e); const r = e.getBoundingClientRect(); if (r.width * r.height < 900) continue; const f = window.frameElement ? frameElement.getBoundingClientRect() : { x: 0, y: 0 }; __log.push([Math.round(t), nm(e), w, Math.round(r.x + f.x), Math.round(r.y + f.y), Math.round(r.width), Math.round(r.height)]); } }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
  document.documentElement ? go() : addEventListener('DOMContentLoaded', go); })()`;
/* 一個動作：[名字, 在哪一頁, 按哪顆（名字或 css）]；名字可以用 | 連著按，只拍最後一下 */
const G = {
  learn: { tab: null, A: [['更多 開', 'L', '=更多'], ['更多 收', 'L', '=更多'], ['更多→設定 開', 'L', '=更多|=設定'], ['設定 換到麥克風', 'L', '=麥克風'], ['設定 換到學習檔案', 'L', '=學習檔案'], ['設定 換到紀錄', 'L', '=紀錄與雲端'], ['設定 換到進階', 'L', '=進階'], ['設定 收', 'L', '#sclose'], ['外觀 開', 'L', '=更多|=外觀'], ['外觀 收', '*', '=關閉']] },
  learn2: { tab: null, A: [['課堂重點 開', 'L', '=更多|=課堂重點'], ['課堂重點 收', 'L', '=關閉'], ['交辦 開', 'L', '=更多|=交辦 Claude'], ['交辦 收', 'L', '=關閉'], ['AI 用量 開', 'L', '=更多|~AI 用量'], ['AI 用量 收', 'L', '=關閉'], ['家教模式 開', 'L', '=家教模式'], ['家教模式 收', 'L', '=關閉']] },
  tabs: { tab: null, A: [['學習→筆記', 'T', '=筆記'], ['筆記→學習', 'T', '=學習'], ['學習→檔案', 'T', '=檔案'], ['檔案→筆記', 'T', '=筆記'], ['筆記→檔案', 'T', '=檔案'], ['檔案→學習', 'T', '=學習'], ['並排 開', 'T', '~並排'], ['並排 收', 'T', '~並排']] },
  files: { tab: '檔案', A: [['⋯ 開', 'N', '#nfMore'], ['⋯ 收', 'N', '@20,600'], ['新增 開', 'N', '#v5Add'], ['新增 收', 'N', '@20,600'], ['新資料夾 開', 'N', '#v5Add|=新資料夾'], ['新資料夾 收', 'N', '=取消'], ['檔案的⋯ 開', 'N', '#nfList .nfItem button:last-of-type'], ['檔案→改名', 'N', '=改名'], ['改名 收', 'N', '=取消'], ['AI 整理 開', 'N', '#nfAI'], ['AI 整理 收', 'N', 'section[aria-label="AI 整理"] [aria-label="關閉"]']] },
  files2: { tab: '檔案', A: [['一鍵講義 開', 'N', '#nfHo'], ['講義 資料與要求 展開', 'N', '#hoMoreB'], ['講義 選排版 開', 'N', '#hoLayB'], ['講義 選排版 收', 'N', '=返回'], ['一鍵講義 收', 'N', '#ntHo [data-x]'], ['使用說明 開', 'N', '#nfMore|=使用說明'], ['使用說明 下一步', 'N', '=下一步'], ['使用說明 略過', 'N', '=略過'], ['打開筆記本', 'N', '#nfList .nfItem']] },
  notes: { tab: '筆記', A: [['筆 開', 'N', '=筆'], ['筆→螢光筆', 'N', '=螢光筆|=螢光筆'], ['螢光筆 收', 'N', 'aside [aria-label=關閉]'], ['橡皮擦 開', 'N', '=橡皮擦|=橡皮擦'], ['橡皮擦 收', 'N', 'aside [aria-label=關閉]'], ['套索 開', 'N', '=套索|=套索'], ['套索 收', 'N', 'aside [aria-label=關閉]'], ['AI 筆', 'N', '=AI 筆'], ['插入圖片 開', 'N', '#nqImgBtn'], ['插入圖片 收', 'N', '@600,500'], ['收起筆盒', 'N', '=收起筆盒'], ['展開筆盒', 'N', '~筆盒']] },
  notes2: { tab: '筆記', A: [['工具更多 開', 'N', '#nqMore'], ['工具更多 收', 'N', '@400,500'], ['形狀', 'N', '#nqMore|=形狀'], ['形狀 收', 'N', '=關閉'], ['印章', 'N', '#nqMore|=印章'], ['印章 收', 'N', '=關閉'], ['紙張', 'N', '#nqMore|=紙張'], ['紙張 收', 'N', '=關閉'], ['計算機', 'N', '#nqMore|=計算機'], ['計算機 收', 'N', '=關閉'], ['複習', 'N', '#nqMore|=複習'], ['複習 收', 'N', '=關閉']] },
  notes3: { tab: '筆記', A: [['直尺', 'N', '#nqMore|=直尺'], ['直尺 收', 'N', '=收起直尺'], ['手寫轉文字', 'N', '#nqMore|=手寫轉文字'], ['手寫轉文字 收', 'N', '=關閉'], ['搜尋', 'N', '#nqMore|=搜尋'], ['搜尋 收', 'N', '=關閉'], ['筆記設定', 'N', '#nqMore|=設定'], ['筆記設定 收', 'N', '=關閉'], ['頁面選單 開', 'N', '#lnMoN'], ['頁面總覽', 'N', '=頁面總覽'], ['頁面總覽 收', 'N', '=關閉'], ['新增頁面', 'N', '=新增頁面'], ['AI 對話 開', 'N', '#nqAI'], ['AI 對話 收', 'N', '#nqAI']] },
  lesson: { tab: null, A: [['開始上課', 'L', '#vbtn'], ['打字模式', 'L', '~打字'], ['回語音', 'L', '#vbtn'], ['上課中 更多', 'L', '=更多'], ['結束上課', 'L', '~結束']] }
};
(async () => {
  for (const g of (process.argv[3] || Object.keys(G).join()).split(',')) {
    const C = G[g], dir = path.join(OUT, g); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const a = await open({ touch: true, init: CLOCK, w: +process.env.VW || 1280, h: +process.env.VH || 800 }), T = a.pg.mainFrame(), all = () => a.pg.frames();
    if (process.env.STYLE) await T.evaluate(s => window.setLook && setLook({ style: s, auto: 'off' }), process.env.STYLE);
    if (C.tab) { await S.tab(a, C.tab); await sleep(3500); } else await sleep(1200);
    for (const f of all()) await f.evaluate(() => [...document.querySelectorAll('button')].filter(b => /^(跳過|知道了|略過)$/.test(b.textContent.trim()) && b.offsetWidth).forEach(b => b.click())).catch(() => {}); await sleep(900);
    const cd = await a.ctx.newCDPSession(a.pg); await cd.send('Animation.enable');
    const speed = async r => { await cd.send('Animation.setPlaybackRate', { playbackRate: r }); for (const f of all()) await f.evaluate(r => window.__slow && __slow(r), r).catch(() => {}); };
    const find = async (w, q) => { if (q[0] === '@') return q.slice(1).split(',').map(Number); for (const f of w === 'L' ? all().filter(f => /app-learn/.test(f.url())) : w === 'N' ? [a.N()] : w === 'T' ? [T] : all()) { const p = await f.evaluate(q => {
      const V = b => { const r = b.getBoundingClientRect(); if (r.width < 6 || r.height < 6 || !b.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return 0; const x = r.x + r.width / 2, y = r.y + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return 0; const h = document.elementFromPoint(x, y); return h && (b.contains(h) || h.contains(b)); }, t = b => (b.getAttribute('aria-label') || b.textContent).trim();
      const B = /^[=~]/.test(q) ? [...document.querySelectorAll('button,[role=button],[role=menuitem],[role=tab]')].filter(V) : [...document.querySelectorAll(q)].filter(V), n = q.slice(1), b = q[0] === '=' ? B.filter(b => t(b) === n || b.textContent.trim() === n).pop() : q[0] === '~' ? B.find(b => t(b).includes(n) || b.textContent.includes(n)) : B[0]; if (!b) return null;
      const r = b.getBoundingClientRect(), f = window.frameElement ? frameElement.getBoundingClientRect() : { x: 0, y: 0 }; return [f.x + r.x + r.width / 2, f.y + r.y + r.height / 2]; }, q).catch(() => null); if (p) return p; } return null; };
    const rec = [];
    for (const [name, w, q] of C.A) { const Q = q.split('|'); let p; for (let i = 0; i < Q.length; i++) { p = null; for (let k = 0; k < 6 && !p; k++) { p = await find(w, Q[i]); if (!p) await sleep(250); } if (!p) break; if (i < Q.length - 1) { await a.pg.mouse.click(...p); await sleep(900); } }
      if (!p) { console.log(g, name, '找不到鍵'); continue; }
      const n = rec.length, F = []; await speed(RATE); for (const f of all()) await f.evaluate(() => window.__watch && __watch(1)).catch(() => {}); const v = () => T.evaluate(() => performance.now()); const shot = async () => { const t = await v(); await a.pg.screenshot({ path: path.join(dir, `${n}_${F.length}.jpg`), type: 'jpeg', quality: 70 }); F.push(Math.round(t)); };
      await shot(); await a.pg.mouse.click(...p); const t0 = await v(); while (await v() - t0 < SPAN) await shot(); const log = []; for (const f of all()) log.push(...await f.evaluate(() => { if (!window.__watch) return []; __watch(0); return __log; }).catch(() => [])); await speed(1); await sleep(w === 'T' || g === 'lesson' ? 1500 : 700); rec.push({ name, F, log, p }); fs.writeFileSync(path.join(dir, 'rec.json'), JSON.stringify(rec)); }
    console.log(g, rec.length + '／' + C.A.length, '頁面錯誤', a.errs.length, a.errs.slice(0, 2)); await a.close();
  } process.exit(0);
})().catch(e => { console.log(e); process.exit(1); });
