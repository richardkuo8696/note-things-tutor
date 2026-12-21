/* 對照版的秒數標籤：每次你講完（或打字送出）起算，老師開口要幾秒、第一格圖上畫板要幾秒。
   兩個版本同一套算法：起點＝三段式語音判定你講完的那一刻；開口＝聽到第一個聲音；第一格＝這回合第一個圖形上畫板。
   點標籤可以看最近 8 回合。 */
(function () {
  if (window.__cmpHud) return; window.__cmpHud = 1;
  const NAME = '@@ENGINE@@';
  let cur = null, seen = null; const hist = [];
  const now = () => performance.now();
  window.__cmpFirst = () => { if (cur && cur.first == null) cur.first = (now() - cur.t0) / 1000; };
  const f = v => v == null ? '—' : v.toFixed(1) + ' 秒';
  let el = null, list = null;
  function mount() { if (el || !document.body) return;
    const st = document.createElement('style');
    st.textContent = '#cmpHud{position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top,0px));z-index:2147482990;font:600 12px/1 system-ui,sans-serif;padding:7px 12px;border-radius:999px;background:#111;color:#fff;border:0;opacity:.88;cursor:pointer;white-space:nowrap}'
      + '#cmpList{position:fixed;left:50%;transform:translateX(-50%);top:calc(42px + env(safe-area-inset-top,0px));z-index:2147482990;background:#111;color:#fff;border-radius:12px;padding:10px 14px;font:12px/1.7 system-ui,sans-serif;display:none;min-width:220px}'
      + '#cmpList.on{display:block}#cmpList b{display:block;margin-bottom:2px}'
      + '@media (max-width:760px){#cmpHud{top:calc(60px + env(safe-area-inset-top,0px));font-size:11px}#cmpList{top:calc(92px + env(safe-area-inset-top,0px))}}';
    document.head.appendChild(st);
    el = document.createElement('button'); el.type = 'button'; el.id = 'cmpHud'; document.body.appendChild(el);
    list = document.createElement('div'); list.id = 'cmpList'; document.body.appendChild(list);
    el.onclick = () => { list.classList.toggle('on'); draw(); }; draw(); }
  function draw() { if (!el) return; const L = cur || hist[hist.length - 1];
    /* 12/21：每次計時都重寫一樣的字 → 閒置時一秒好幾次整頁重算樣式（手機耗電、點按時卡一下）。字有變才寫 */
    let tx = NAME + (L ? ' · 開口 ' + f(L.voice) + ' · 第一格 ' + f(L.first) : ' · 講一句話開始計時');
    if (window.__vlab && window.__triHeard) tx += ' · 聽到：' + String(window.__triHeard).slice(-18);
    if (el.textContent !== tx) el.textContent = tx;
    if (list.classList.contains('on')) { list.innerHTML = '<b>' + NAME + '：最近幾回合（從你講完起算）</b>';
      const all = hist.concat(cur && hist[hist.length - 1] !== cur ? [cur] : []).slice(-8);
      if (!all.length) list.append('還沒有紀錄');
      all.forEach((h, i) => { const d = document.createElement('div'); d.textContent = (i + 1) + '. 開口 ' + f(h.voice) + '　第一格 ' + f(h.first); list.appendChild(d); });
      const R = window.__drawReqs; if (R && R.length) { const b = document.createElement('b'); b.style.marginTop = '8px'; b.textContent = '畫圖收到的要求（最近 6 張，新的在下面）'; list.appendChild(b);
        R.slice(-6).forEach(r => { const d = document.createElement('div'); d.style.cssText = 'max-width:560px;white-space:normal;opacity:.92'; d.textContent = new Date(r.t).toLocaleTimeString().slice(0, 8) + '［' + r.src + '］' + String(r.req).replace(/\s+/g, ' ').slice(0, 140); list.appendChild(d); }); } } }
  setInterval(() => { mount(); const T = window.__triT;
    if (T && T !== seen) { seen = T;
      if (/學生|打字/.test(T.why || '')) { if (cur) { hist.push(cur); while (hist.length > 20) hist.shift(); } cur = { t0: (T.lat && T.lat.t0) || now(), voice: null, first: null, T }; } }
    if (cur && cur.T && cur.T.lat) { const l = cur.T.lat; if (cur.voice == null && l.voice) cur.voice = (l.voice - cur.t0) / 1000; }
    draw(); }, 200);
})();
