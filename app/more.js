/* 右上「更多」：一張看得懂的選單（12/22 Richard：一使用就知道怎麼用）
   以前按下去是把五、六顆沒有字的小圖示散到左邊和右上角。現在全部收在同一張卡：每一列有圖示和名字，開關看得到現在是開還是關。
   每一列都是按原本那顆鍵（原本的鍵留在頁面裡、只是看不到），功能一個都沒少，也不用另外維護一份邏輯。 */
(() => {
  const LN = window.__ntLine; if (!LN || !LN.more) return;
  const $ = i => document.getElementById(i), H = document.documentElement, B = document.body, RM = matchMedia('(prefers-reduced-motion:reduce)');
  const I = d => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const IC = {
    depth: I('<path d="M12 3.5 21 8l-9 4.5L3 8z"/><path d="m3 12 9 4.5 9-4.5M3 16l9 4.5 9-4.5"/>'),
    snd: I('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="w" d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11"/><path class="x" d="m16 9.5 5 5m0-5-5 5"/>'),
    agent: I('<path d="m11 3 1.7 5.3L18 10l-5.3 1.7L11 17l-1.7-5.3L4 10l5.3-1.7z"/><path d="M18.5 15v5M16 17.5h5"/>'),
    note: I('<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4M9 12h6M9 16h4"/>'),
    chat: I('<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M8 9.5h8M8 12.5h5"/>'),
    look: I('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" stroke="none"/>'),
    plan: I('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4"/>'),
    use: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="15" cy="15" r="12" opacity=".22"/><circle class="on" cx="15" cy="15" r="12" stroke-linecap="round" transform="rotate(-90 15 15)"/></svg>',
    flow: I('<path d="M3 9c3-4 6-4 9 0s6 4 9 0M3 15.500c3-4 6-4 9 0s6 4 9 0"/>'),
    set: I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>')
  };
  const css = document.createElement('style'); css.id = 'lnMenuCss'; css.textContent = `
  #lnMenu{position:fixed;z-index:40;top:calc(var(--v15st,env(safe-area-inset-top,0px)) + 64px);right:16px;width:332px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 84px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;box-sizing:border-box;padding:10px;border-radius:28px;color:var(--gdInk,var(--ink,#111));font:15px/1.35 "Noto Sans TC","PingFang TC",system-ui,sans-serif;background:var(--pane,#fff);border:1px solid var(--line,rgba(127,127,127,.25));box-shadow:0 24px 60px -20px rgba(40,28,8,.45);opacity:0;visibility:hidden;pointer-events:none;transform-origin:calc(100% - 22px) -20px;transform:scale(.86) translateY(-10px);transition:opacity .16s ease,transform .2s cubic-bezier(.4,0,.8,.4),visibility 0s .2s}
  html.lnM #lnMenu{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity .16s ease,transform .38s cubic-bezier(.2,1.1,.3,1)}
  html.gd #lnMenu{background:linear-gradient(180deg,#fffefb,#f8f4ec);border-color:var(--gdE);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 0 0 .75px rgba(150,118,56,.24),0 28px 60px -22px rgba(84,64,26,.5)}
  html.gd.gdK #lnMenu{background:linear-gradient(180deg,#302c25,#1c1a16);box-shadow:inset 0 1px 0 rgba(255,234,190,.12),0 28px 60px -20px rgba(0,0,0,.8)}
  #lnMenu button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
  #lnMenu button:focus-visible{outline:2px solid var(--ln);outline-offset:-2px}
  #lnMenu svg{flex:none;display:block}
  #lnMenu .tl{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}
  #lnMenu .tl button{height:92px;padding:14px;border-radius:20px;display:flex;flex-direction:column;justify-content:space-between;background:var(--gdP,rgba(127,127,127,.1));box-shadow:var(--gdPs,none);transition:background-color .25s,color .25s,scale .18s cubic-bezier(.3,1.5,.5,1)}
  #lnMenu .tl button:active{scale:.96}
  #lnMenu .tl b{font-weight:650;font-size:15px;display:flex;justify-content:space-between;align-items:baseline}#lnMenu .tl em{font-style:normal;font-weight:500;font-size:13px;opacity:.74}
  #lnMenu .tl .on{background:var(--gdM,var(--ink,#111));color:var(--gdOn,var(--pane,#fff));box-shadow:var(--gdMs,none)}#lnMenu .tl .on em{opacity:.8}
  #lnMenu .off .w,#lnMenu .tl :not(.off)>svg .x{display:none}
  #lnMenu .rw{display:flex;align-items:center;gap:14px;width:100%;min-height:50px;padding:0 14px;border-radius:16px;font-weight:550;transition:background-color .15s}
  #lnMenu .rw svg{opacity:.8}#lnMenu .rw span{flex:1;min-width:0}#lnMenu .rw em{font-style:normal;font-weight:500;font-size:13px;opacity:.74;font-variant-numeric:tabular-nums;white-space:nowrap}
  #lnMenu .rw:active{background:rgba(168,123,41,.16)}@media(hover:hover){#lnMenu .rw:hover{background:rgba(168,123,41,.10)}}
  #lnMenu .sg{display:flex;padding:3px;border-radius:15px;background:rgba(120,92,40,.12);gap:2px}#lnMenu .sg button{min-width:44px;height:36px;padding:0 12px;border-radius:12px;font-size:13px;font-weight:600;text-align:center;opacity:.7;transition:opacity .2s,background-color .2s}#lnMenu .sg .on{opacity:1;background:var(--gdP,var(--pane,#fff));box-shadow:var(--gdPs,0 1px 4px rgba(0,0,0,.2))}
  #lnMenu .sb{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -10px 8px;padding:4px 10px}#lnMenu .sb button{flex:none;height:44px;padding:0 16px;border-radius:22px;font-weight:600;font-size:14px;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:44px;background:var(--gdP,rgba(127,127,127,.1));box-shadow:var(--gdPs,none)}#lnMenu .sb{align-items:center}#lnMenu .sb{-webkit-mask:linear-gradient(90deg,transparent,#000 var(--ml,0px),#000 calc(100% - var(--mr,0px)),transparent);mask:linear-gradient(90deg,transparent,#000 var(--ml,0px),#000 calc(100% - var(--mr,0px)),transparent)}#lnMenu .sb i{flex:none;font-style:normal;font-size:13px;color:var(--mut);padding:0 4px 0 6px}#lnMenu .sb .on{box-shadow:inset 0 0 0 1.5px var(--gdLn,var(--ink,#111)),0 6px 14px -8px rgba(150,108,34,.5)}
  #lnMenu .sw7{display:grid;grid-template-columns:repeat(7,1fr);padding:2px 4px 10px}#lnMenu .sw7 button{display:grid;justify-items:center;gap:6px;padding:4px 0;font-size:11px;line-height:1.2;white-space:nowrap;opacity:.8}#lnMenu .sw7 i{position:relative;width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(128,110,80,.35)}#lnMenu .sw7 u{position:absolute;right:-1px;bottom:-1px;width:11px;height:11px;border-radius:50%;box-shadow:0 0 0 2px var(--pane,#fff)}html.gd #lnMenu .sw7 u{box-shadow:0 0 0 2px #faf7f0}html.gd.gdK #lnMenu .sw7 u{box-shadow:0 0 0 2px #242019}#lnMenu .sw7 [aria-checked=true]{opacity:1;font-weight:650}#lnMenu .sw7 [aria-checked=true] i{outline:2px solid var(--ln);outline-offset:2.5px}
  #lnMenu .sw7 button:focus-visible{outline:2px solid var(--ln);outline-offset:-1px;border-radius:12px}#lnMenu .sw7 [aria-checked=true]:focus-visible{outline:none}
  #lnMenu .cus{display:flex;gap:8px;padding:0 10px 10px}#lnMenu .cus label{flex:1;display:flex;align-items:center;gap:8px;font-size:13px}#lnMenu .cus input{appearance:none;-webkit-appearance:none;width:34px;height:34px;padding:0;border:0;border-radius:12px;background:none;overflow:hidden}#lnMenu .cus input::-webkit-color-swatch-wrapper{padding:0}#lnMenu .cus input::-webkit-color-swatch{border:1px solid rgba(128,110,80,.35);border-radius:12px}
  #lnMenu hr{border:0;height:1px;margin:6px 14px;background:currentColor;opacity:.1}
  html.lnM #catDel{left:50%!important;top:50%!important;translate:-50% -50%;z-index:40}
  html.ln #lnMo svg circle{transition:transform .3s cubic-bezier(.2,.8,.2,1);transform-origin:12px 12px}html.lnM #lnMo svg{rotate:90deg}html.ln #lnMo svg{transition:rotate .3s cubic-bezier(.2,.8,.2,1)}
  @media(max-height:560px){#lnMenu{width:520px}#lnMenu .tl button{height:64px}#lnMenu .ls{display:grid;grid-template-columns:1fr 1fr}#lnMenu hr{display:none}#lnMenu .ls>:is(.lk,.sw7,.cus){grid-column:1/-1}#lnMenu .lk{padding-bottom:0}}
  @media(prefers-reduced-motion:reduce){#lnMenu,html.lnM #lnMenu{transition:none}}`;
  document.head.append(css);
  const m = document.createElement('div'); m.id = 'lnMenu'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', '更多'); B.append(m);
  const on = e => !!e && e.getAttribute('aria-pressed') === 'true', rail = t => [...document.querySelectorAll('#rail button')].find(b => (b.title || b.getAttribute('aria-label') || '').startsWith(t));
  const subs = () => { const r = $('rail'); if (!r) return []; const k = [...r.children], i = k.findIndex(x => x.tagName === 'HR'); return (i < 0 ? [] : k.slice(0, i)).filter(x => x.classList.contains('cat0')); };
  const shell = () => { try { return parent !== window && parent.__v5Settings ? parent : null; } catch (e) { return null; } };
  /* 外觀：有外框就用外框的（含紙本、深夜藍等風格），沒有外框（手機）直接切深淺 */
  const dark = () => B.dataset.theme === 'ntd', theme = n => { const b = [...document.querySelectorAll('#themes button')].find(b => b.textContent.trim() === n); if (b && !b.classList.contains('on')) b.click(); };
  const WT = () => { try { return window.__ntWater || (parent !== window && parent.__ntWater) || null; } catch (e) { return null; } };   /* 水流導覽（water.js） */
  let R = [];   /* 每一列：[鍵名, 是否要出現, 按下去做什麼, 按完要不要留著選單] */
  function draw() {
    const PL = window.__ntPLook;   /* 手機：跟平板一樣七種外觀（phone-look.js） */
    const D = $('v15depth'), S = $('v15mute'), U = $('ntq'), L = subs(), n = $('nttBtn'), hid = n && +getComputedStyle(n).opacity < .1, A = rail('交辦'), N = rail('筆記'), C = $('cvBtn'), chat = C && (($('cvBadge') || {}).textContent || '').trim(), G = rail('設定');
    const u = U ? (U.getAttribute('aria-label') || '').match(/今天\s*([\d.]+)/) : null, ring = U && U.querySelector('circle.on');
    const row = (k, i, t, e) => '<button type="button" class="rw" data-k="' + k + '">' + i + '<span>' + t + '</span>' + (e || '') + '</button>', tile = (k, i, t, v, c) => '<button type="button" class="' + c + '" data-k="' + k + '" aria-pressed="' + v + '">' + i + '<b>' + t + '<em>' + (v ? '開' : '關') + '</em></b></button>';
    m.innerHTML = (L.length ? '<div class="sb" aria-label="科目"><i>科目</i></div>' : '') +
      '<div class="tl">' + (D ? tile('depth', IC.depth, '深度模式', on(D), on(D) ? 'on' : '') : '') + (S ? tile('snd', IC.snd, '老師聲音', !on(S), on(S) ? 'off' : 'on') : '') + '</div><div class="ls">' +
      (hid ? row('plan', IC.plan, '家教模式') : '') + (A ? row('agent', IC.agent, '交辦 Claude') : '') + (N ? row('note', IC.note, '課堂重點') : '') + (chat ? row('chat', IC.chat, '這堂課的對話', '<em>' + chat + ' 句</em>') : '') + '<hr>' +
      (shell() ? row('look', IC.look, '外觀') : PL ? '<div class="rw lk">' + IC.look + '<span>外觀</span></div><div class="sw7" role="radiogroup" aria-label="外觀">' + PL.list().map(x => '<button type="button" role="radio" data-k="look:' + x.id + '" aria-checked="' + (x.id === PL.now()) + '"><i style="background:' + (x.d ? 'linear-gradient(135deg,' + x.d + ' 50%,' + x.s + ' 50%)' : 'linear-gradient(135deg,#f8f5ee 50%,#211f1b 50%)') + '"><u style="background:' + (x.a || '#c9a04c') + '"></u></i>' + x.n + '</button>').join('') + '</div>' + (PL.now() === 'custom' ? '<div class="cus">' + [['d', '背景'], ['s', '紙張'], ['a', '重點']].map(([k, t]) => '<label>' + t + '<input type="color" data-c="' + k + '" value="' + PL.custom()[k] + '"></label>').join('') + '</div>' : '') : '<div class="rw">' + IC.look + '<span>外觀</span><div class="sg"><button type="button" data-k="light"' + (dark() ? '' : ' class="on"') + '>淺色</button><button type="button" data-k="dark"' + (dark() ? ' class="on"' : '') + '>深色</button></div></div>') +
      (U ? row('use', IC.use, 'AI 用量', '<em>今天 ' + (u ? (+u[1]).toFixed(1) : '0.0') + ' 點</em>') : '') + (G ? row('set', IC.set, '設定') : '') + (WT() ? row('flow', IC.flow, '看一遍怎麼用') : '') + '</div>';
    const c = m.querySelector('.rw circle.on'); if (c) { const d = ring && (ring.getAttribute('stroke-dasharray') || '').split(/\s+/).map(Number), f = d && d[1] ? d[0] / (d[0] + d[1] < 90 && d[1] > 80 ? d[1] : d[0] + d[1]) : 0; c.setAttribute('stroke-dasharray', (f * 75.4).toFixed(1) + ' 75.4'); if (!(f > .004)) c.style.display = 'none'; }
    const sb = m.querySelector('.sb'); if (sb) L.forEach(b => { const x = document.createElement('button'); x.type = 'button'; x.textContent = b.title; x.classList.toggle('on', b.classList.contains('on')); let t = 0, held = 0;
      /* 長按＝刪除科目，走原本的確認視窗 */
      const del = e => { e && e.preventDefault(); held = 1; const d = b.querySelector('.del'); d && d.click(); }, stop = () => clearTimeout(t); x.onpointerdown = () => { held = 0; t = setTimeout(del, 550); }; x.onpointerup = x.onpointercancel = x.onpointerleave = stop; x.oncontextmenu = del;
      x.onclick = () => { if (held) return; b.click(); LN.more(false); }; sb.append(x); });
    /* 科目很多：打開就看得到現在這一科，兩邊淡出表示還可以滑 */
    if (sb) { const o = sb.querySelector('.on'), ed = () => { sb.style.setProperty('--ml', Math.min(36, sb.scrollLeft) + 'px'); sb.style.setProperty('--mr', Math.max(0, Math.min(36, sb.scrollWidth - sb.clientWidth - sb.scrollLeft)) + 'px'); }; if (o) sb.scrollLeft = o.offsetLeft - (sb.clientWidth - o.offsetWidth) / 2; sb.onscroll = ed; ed(); }
    const go = e => () => e.click();
    R = { depth: [D && go(D), 1], snd: [S && go(S), 1], plan: [n && go(n)], agent: [A && go(A)], note: [N && go(N)], chat: [C && go(C)], look: [() => shell().__v5Settings()], light: [() => theme('淺色'), 1], dark: [() => theme('深色'), 1], use: [U && go(U)], set: [G && go(G)], flow: [() => setTimeout(() => WT().run(), 260)] };
    if (PL) PL.list().forEach(x => { R['look:' + x.id] = [() => PL.set(x.id), 1]; }); m.querySelectorAll('[data-c]').forEach(i => { i.oninput = () => PL.setCustom({ [i.dataset.c]: i.value }); });
  }
  m.addEventListener('click', e => { const b = e.target.closest('[data-k]'), r = b && R[b.dataset.k]; if (!r || !r[0]) return; e.stopPropagation(); if (!r[1]) LN.more(false); r[0](); if (r[1]) { const k = b.dataset.k; setTimeout(() => { draw(); const x = m.querySelector('[data-k="' + k + '"]'); x && x.focus({ preventScroll: true }); }, 60); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.documentElement.classList.contains('lnM')) { LN.more(false); $('lnMo').focus({ preventScroll: true }); } });
  let was = false; new MutationObserver(() => { const o = H.classList.contains('lnM'); if (o === was) return; was = o; $('lnMo').setAttribute('aria-expanded', o); if (!o) return; m.scrollTop = 0; draw();
  }).observe(H, { attributes: true, attributeFilter: ['class'] });
})();
