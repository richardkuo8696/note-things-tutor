/* MIX A 引擎：分鏡引擎裡的「kin 面板」＝一塊 Kinema 元件動畫（在 iframe 裡，sb.js 之後載入）
   分鏡負責骨架（一格一格、排版、補動畫）；需要專業學科元件（電路、運放、波形、受力、透鏡…）的那一塊，
   模型寫 {"kind":"kin","pack":"electronics","want":"…"}，外層頁面（mixa.html）請 Haiku 照 want 寫 Kinema 場景，
   用 postMessage {cmd:'kin', key, spec} 送進來；這裡把 Kinema 播放器放進那塊面板。
   - 面板在分鏡排版裡固定 900×560（16:10）；Kinema 畫在「實際螢幕像素」上（反向縮放，再放大 Z 倍），所以字是 Kinema 自己的字級，不會被分鏡縮放糊掉或變小。
   - 同一個 key（同一份 want）不管分鏡重排幾次（邊寫邊播會一直 extend），都沿用同一個播放器，不會重播。
   - 場景還沒到之前顯示淡色「元件繪製中」；畫失敗就顯示 want 的文字（不留白）。 */
(function () {
  const K = window.Kinema, BW = 800, BH = 500;
  const M = new Map();   // key → { spec, host, p, fail, seen }
  const css = document.createElement('style');
  css.textContent = '.kinph{position:relative;width:' + BW + 'px;height:' + BH + 'px}' +
    '.kinhost{position:absolute;left:0;top:0;transform-origin:0 0}' +
    '.kinwait{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;border-radius:12px;background:#f4f5f7;color:#8a8f98;font:500 22px -apple-system,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;animation:kinp 1.6s ease-in-out infinite}' +
    '.kinwait.fail{animation:none;background:#fafafa;color:#333;font-size:24px;line-height:1.6;padding:40px;text-align:left;align-items:flex-start;justify-content:flex-start}' +
    '@keyframes kinp{50%{opacity:.55}}';
  document.head.appendChild(css);
  const entry = key => { let e = M.get(key); if (!e) { e = { spec: null, host: null, p: null, fail: '', seen: 0, want: '' }; M.set(key, e); } return e; };

  SB.R.kin = async p => {
    const key = String(p.key || ''), e = entry(key); e.want = String(p.want || '');
    if (!key) throw new Error('kin 沒有元件');   /* 沒有要畫的元件：不留空框 */
    const d = document.createElement('div'); d.className = 'kinph'; d.dataset.kin = key; d.dataset.minf = '30';
    return d;
  };
  function wait(e, node) {
    let w = node.querySelector('.kinwait'); if (e.p && !e.fail) { if (w) w.remove(); return; }
    if (!w) { w = document.createElement('div'); w.className = 'kinwait'; node.appendChild(w); }
    if (e.fail) { w.classList.add('fail'); w.textContent = e.want; } else w.textContent = '元件繪製中';
  }
  /* Kinema 的圖表元件是固定像素大小，畫在大面板裡會偏小：讓 Kinema 以為畫面小一點（÷Z），再放大 Z 倍貼滿面板 */
  const Z = 1;   /* 試過 1.4：Kinema 會自己取景放大，結果一樣大只是變糊，所以維持 1 */
  function size(e, s) { if (!e.host) return; s = s || e.s || 1; e.s = s; Object.assign(e.host.style, { width: BW * s / Z + 'px', height: BH * s / Z + 'px', transform: 'scale(' + Z / s + ')' }); }
  function start(e) {
    if (e.p || !e.spec || !e.host || !e.host.isConnected) return;
    try { e.p = K.play(e.host, JSON.parse(JSON.stringify(e.spec)), { theme: document.documentElement.classList.contains('dk') ? { ...K.themes.deep, glow: 0, bg: 'rgba(0,0,0,0)', ink: '#ececf0', font: K.themes.print.font, lw: 2.2, radius: 6 } : 'print', quality: 'auto', autoplay: true, pauseOffscreen: false }); }
    catch (err) { e.fail = String(err && err.message || err); e.p = null; }
  }
  /* 分鏡每格處理完一塊面板就呼叫：把 Kinema 播放器搬進這一格的面板，跟著縮放 */
  SB.onPanel = (P, s) => {
    const node = P.node; if (!node || !node.dataset || !node.dataset.kin) return;
    const e = entry(node.dataset.kin); e.seen = performance.now();
    if (!e.host) { e.host = document.createElement('div'); e.host.className = 'kinhost'; }
    if (e.host.parentNode !== node) node.appendChild(e.host);
    size(e, s); start(e); wait(e, node);
  };
  /* 外層送來（或更新）Kinema 場景：串流中會送好幾次，步驟變多就接著演（不重頭播） */
  addEventListener('message', ev => {
    const m = ev.data || {}; if (m.cmd !== 'kin') return; const e = entry(String(m.key || ''));
    if (m.fail) { if (!e.spec) e.fail = String(m.fail); }
    else if (m.spec) {
      const s = JSON.parse(JSON.stringify(m.spec)); s.title = ''; e.spec = s; e.fail = '';
      if (e.p) { try { const p = e.p, t = p.t, was = p.playing || p.wantPlay || p.t >= p.scene.duration - 1e-3; p.load(JSON.parse(JSON.stringify(s))); p.seek(t); if (was && !p.playing) p.play(); } catch (err) { console.warn('[kin] load', err); } }
      else start(e);
    }
    const node = e.host && e.host.parentNode; if (node && node.dataset && node.dataset.kin) wait(e, node);
    else document.querySelectorAll('.kinph[data-kin="' + CSS.escape(String(m.key || '')) + '"]').forEach(n => wait(e, n));
  });
  /* 不在畫面上超過 8 秒的播放器收掉（場景留著，之後又出現就重建） */
  setInterval(() => { const now = performance.now(); M.forEach(e => { if (e.p && (!e.host || !e.host.isConnected) && now - e.seen > 8000) { try { e.p.destroy(); } catch (_) { } e.p = null; if (e.host) e.host.innerHTML = ''; } }); }, 2000);
  SB.kin = M;
})();
