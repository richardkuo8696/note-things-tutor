/* 每種外觀自己的手感（12/28 Richard：加強不同介面各自的交互方式）。
   根因：五種外觀以前只有顏色和邊框不同，按下去都是同一圈光、選取都是同一塊底滑過去，所以用起來像同一套介面換色。
   操作的位置、手勢都一樣，換外觀不用重學；變的是「按下去發生什麼」：
     白金、黑金　整顆鍵原地淡淡暗（亮）一下就退。黑金縮得短而脆，白金慢慢回來（12/30 起都不彈）。
     深夜藍　原地亮一下，四個角框從外面鎖進來；按鍵幾乎不縮，像玻璃螢幕。
     黑板　原地亮一下，粉塵往下掉；按鍵歪一點點，不彈。
     紙本　按鍵往下陷一點，墨水從手指的位置暈開。
   不可以有任何東西「掃過去」（12/28 21:44 Richard：點到什麼就有一道金色從左上斜切到右邊、或左滑到右，不要）：
     白金珠光、黑金上緣金光、深夜藍掃描線、黑板斜刷、黑板和紙本由左畫到右的選取記號、面板打開時的那一道，全部拿掉，不要做回來。
   規則：只動 transform、opacity，元件重複使用不一直新增；圖案事先畫好，不用濾鏡。面板停下來才放那一下，不跟進場動畫搶。
   tap.js 呼叫 tap（按下）、mark（選取），fluid.js 呼叫 land（面板到位）。nt_feel=0 關掉。 */
(() => {
  'use strict';
  let off = false; try { off = localStorage.getItem('nt_feel') === '0'; } catch (e) {}
  if (off || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const D = document, H = D.documentElement;
  const kind = () => H.dataset.lk || (H.classList.contains('gdK') ? 'dark' : H.classList.contains('gd') ? 'light' : '');
  const play = (e, k, o) => { const a = new Animation(new KeyframeEffect(e, k, o)); a.play(); return a; };
  const url = s => 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")', FIX = 'position:fixed;left:0;top:0;pointer-events:none;z-index:2147483000;';
  const node = (css, up, over) => { const e = D.createElement('div'); if (over) e.dataset.over = '1';   /* 本來就會跑到按鍵外面的（粉塵、角框），檢查光圈的程式不要算 */
    e.setAttribute('aria-hidden', 'true'); e.dataset.moGhost = e.dataset.nqGhost = '1'; e.style.cssText = css; (up || D.body).append(e); return e; };
  /* 一組：外框（剛好蓋住按鍵，圓角一樣）＋裡面一塊。兩組輪流用，連按兩顆不會搶 */
  const pool = {}; let turn = 0;
  const box = (k, mk) => { const L = pool[k] = pool[k] || []; const i = turn++ % 2; let b = L[i]; if (!b || !b.o.isConnected) { const o = node(FIX + 'overflow:hidden;contain:strict;display:none'); b = L[i] = { o, i: node(mk, o) }; } b.a && b.a.forEach(q => q.cancel()); return b; };
  const fit = (b, r, rad) => Object.assign(b.o.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: rad });
  const done = (b, a) => { b.a = a; const l = a[a.length - 1]; l.onfinish = () => { b.o.style.display = 'none'; }; };
  const EO = 'cubic-bezier(.2,.8,.2,1)';

  /* ---------- 圖案 ---------- */
  const BLOT = url("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><radialGradient id='g'><stop offset='0' stop-color='#2b5490' stop-opacity='.34'/><stop offset='.72' stop-color='#2b5490' stop-opacity='.22'/><stop offset='.9' stop-color='#1f4176' stop-opacity='.36'/><stop offset='1' stop-color='#2b5490' stop-opacity='0'/></radialGradient></defs><path fill='url(#g)' d='M50 3C62 4 66 9 76 12S92 26 94 38 98 52 95 64 84 82 74 88 58 98 46 96 27 92 17 82 3 66 4 53 6 32 14 22 37 2 50 3Z'/></svg>");
  const corner = c => { const g = `linear-gradient(${c},${c})`, L = []; for (const x of ['0', '100%']) for (const y of ['0', '100%']) L.push(`${g} ${x} ${y}/11px 2px no-repeat`, `${g} ${x} ${y}/2px 11px no-repeat`); return L.join(); };

  /* 粉塵：六顆，往下掉 */
  const dust = [], puff = (x, y, w, n = 6) => { while (dust.length < 10) dust.push(node(FIX + 'width:4px;height:4px;margin:-2px;border-radius:46% 54% 60% 40%;background:#f3f6ee;opacity:0', 0, 1)); for (let i = 0; i < n; i++) { const e = dust[(turn * 3 + i) % 10], dx = (Math.random() - .5) * w, s = .35 + Math.random() * .6, fall = 20 + Math.random() * 30; e.__a && e.__a.cancel();
    e.__a = play(e, [{ transform: `translate(${x + dx}px,${y}px) scale(${s})`, opacity: .75 }, { transform: `translate(${x + dx * 1.18}px,${y + fall * .3}px) scale(${s * .9})`, opacity: .55, offset: .4 }, { transform: `translate(${x + dx * 1.25}px,${y + fall}px) scale(${s * .5})`, opacity: 0 }], { duration: 460 + Math.random() * 260, easing: 'cubic-bezier(.35,0,.8,.7)' }); } };

  /* 原地亮（暗）一下：整塊同一個顏色，只有淡入淡出，不移動 */
  const WASH = { light: 'rgba(127,118,100,.13)', dark: 'rgba(246,232,204,.13)', midnight: 'rgba(150,214,255,.18)', chalk: 'rgba(246,248,240,.15)' };
  const wash = (c, r, rad, soft) => { const b = box('wash', 'position:absolute;inset:0'); fit(b, r, rad); b.i.style.background = c; const o = soft ? .5 : 1; done(b, [play(b.i, [{ opacity: o }, { opacity: o, offset: .25 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' })]); };
  const TAP = {
    midnight(r, rad, x, y, soft) { if (soft || r.width > 420) return; const c = pool.cor && pool.cor.isConnected ? pool.cor : pool.cor = node(FIX + `background:${corner('#8fe0ff')};opacity:0`, 0, 1), g = 5; Object.assign(c.style, { left: r.left - g + 'px', top: r.top - g + 'px', width: r.width + g * 2 + 'px', height: r.height + g * 2 + 'px' }); c.__a && c.__a.cancel(); const fx = 1 + 22 / r.width, fy = 1 + 22 / r.height;
      c.__a = play(c, [{ transform: `scale(${fx},${fy})`, opacity: 0 }, { transform: 'none', opacity: 1, offset: .34, easing: 'linear' }, { transform: 'none', opacity: 1, offset: .62 }, { transform: 'none', opacity: 0 }], { duration: 420, easing: EO }); },
    chalk(r, rad, x, y, soft) { puff(x, Math.min(r.bottom - 3, y + 8), Math.min(50, r.width * .7), soft ? 3 : 6); },
    paper(r, rad, x, y, soft) { const S = 100, b = box('paper', `position:absolute;left:0;top:0;width:${S}px;height:${S}px;background:${BLOT} 50% 50%/100% 100% no-repeat`); fit(b, r, rad); const k = Math.min(3.2, Math.max(.5, Math.hypot(r.width, r.height) * .92 / S)), t = `translate(${x - r.left - S / 2}px,${y - r.top - S / 2}px) `;
      done(b, [play(b.i, [{ transform: t + `scale(${k * .12}) rotate(-20deg)`, opacity: soft ? .5 : 1 }, { transform: t + `scale(${k * .82}) rotate(0deg)`, opacity: soft ? .4 : .8, offset: .45 }, { transform: t + `scale(${k}) rotate(8deg)`, opacity: 0 }], { duration: 640, easing: 'cubic-bezier(.12,.7,.3,1)' })]); }
  };
  /* 壓下去的樣子：dn、up＝幾毫秒，s＝縮多少（1＝原本那麼多），z＝彈不彈，add＝另外的動作 */
  const PRESS = { light: { dn: 80, up: 440, s: 1, z: 1 }, dark: { dn: 46, up: 210, s: 1.05, z: .4 }, midnight: { dn: 40, up: 170, s: .4, z: 0 }, chalk: { dn: 60, up: 190, s: .62, z: 0, add: (v, h) => ({ rotate: (-1.1 * v * Math.min(1, 70 / h)).toFixed(2) + 'deg' }) }, paper: { dn: 60, up: 260, s: .34, z: 0, add: v => ({ translate: `0 ${(1.8 * v).toFixed(2)}px` }) } };

  /* 選到的記號：黑板、紙本在新的位置原地淡進來；深夜藍是鎖定。白金、黑金照舊滑過去 */
  const fade = s => play(s, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  const MARK = {
    chalk: fade, paper: fade,
    midnight: s => play(s, [{ transform: 'scale(1.16,1.3)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .5 }, { transform: 'none', opacity: .55, offset: .66 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: EO })
  };

  /* 面板到位：只有黑板抖一點粉塵，其他外觀不放任何東西 */
  const LAND = { chalk: r => puff(r.left + r.width / 2, r.bottom - 4, r.width * .8, 8) };
  window.__ntFeel = {
    kind, press: () => PRESS[kind()],
    tap: (r, rad, x, y, soft) => { const k = kind(), f = TAP[k], w = WASH[k]; if (!f && !w) return false; w && wash(w, r, rad, soft); f && f(r, rad, x, y, soft); return true; },
    mark: s => { const f = MARK[kind()]; return f ? f(s) : null; },
    land: el => { const f = LAND[kind()]; if (!f || !el.isConnected) return; const r = el.getBoundingClientRect(); if (r.width < 90 || r.height < 60 || r.width > innerWidth * .96) return; f({ left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom, rad: getComputedStyle(el).borderRadius }); }
  };
})();
