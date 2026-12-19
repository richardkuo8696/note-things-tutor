/* Kinema — player：把場景畫到 Canvas 上，並負責省運算
   省運算的手段（由上到下越來越省）：
   1. 沒有東西在動就不重畫（停留、暫停、播完時 CPU／GPU 用量是 0）
   2. 靜止的底層演員先畫到快取畫布，每一幀只貼一張圖＋重畫正在動的
   3. 畫質分級 high → mid → low → static（解析度、發光、書寫方式、幀率）
   4. 監測實際幀時間，跟不上就自動降一級（只降不升，避免忽好忽壞）
   5. 捲出畫面、分頁在背景時完全停止 */
(function (K) {
  'use strict';
  const U = K.util, RAD = Math.PI / 180;

  class Player {
    constructor(target, spec, o) {
      o = this.o = o || {};
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (el && el.tagName === 'CANVAS') { this.canvas = el; this.host = el.parentNode; }
      else { this.host = el; this.canvas = document.createElement('canvas'); this.canvas.style.cssText = 'display:block;width:100%;height:100%'; if (el) el.appendChild(this.canvas); this.own = true; }
      this.ctx = this.canvas.getContext('2d');
      const q0 = o.quality || K.quality;      /* K.quality：App 設定可以一次指定所有動畫的畫質（'auto'／high／mid／low／static） */
      this.auto = !q0 || q0 === 'auto';
      this.tier = this.auto ? K.guessTier() : q0;
      if (!K.tiers[this.tier]) this.tier = 'high';
      if (this.auto && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) this.tier = 'static';
      this.themeOpt = o.theme || 'auto';
      this.T = K.resolveTheme(this.themeOpt, this.host);
      this.t = 0; this.playing = false; this.speed = o.speed || 1; this.released = new Set(); this.raf = 0; this.visible = true;
      this.fixed = o.width && o.height ? [o.width, o.height] : null;
      this.st = { frames: 0, drawn: 0, skipped: 0, ema: 0, drawMs: 0, slow: 0, downgrades: 0, cacheHits: 0, partial: 0, full: 0 };
      this.pace = 1; this.vs = 0; this._tick = 0; this.pf = { dt: new Float32Array(900), dr: new Float32Array(900), n: 0, out: 0, t0: 0 };
      this.cache = { canvas: null, key: '' };
      this.load(spec);
      if (K._players) K._players.add(this);
      /* 指標事件：轉給有互動的演員（3D 視窗拖曳旋轉、滾輪／兩指縮放）。沒有演員要接就完全不攔，頁面照常捲動 */
      { const cv = this.canvas, hit = (ev, type, arg) => {
          const r = cv.getBoundingClientRect(), mx = (ev.clientX - r.left) * (this.W / (r.width || this.W)), my = (ev.clientY - r.top) * (this.H / (r.height || this.H)); let done = false;
          for (let i = this.order.length - 1; i >= 0 && !done; i--) { const n = this.order[i]; if (!n.def.pointer || n.space !== 'flow' || !n.visible()) continue; const b = n.box(), k = n.fk * n.st.s; const lx = (mx - n.fx) / k + (b[0] + b[2]) / 2, ly = (my - n.fy) / k + (b[1] + b[3]) / 2; if (type !== 'down' && type !== 'zoom' && this._grab && this._grab !== n) continue; if (n.def.pointer(n, type, lx, ly, arg)) { done = true; if (type === 'down') this._grab = n; } }
          return done; };
        const pts = new Map(); let pinch = 0;
        this._pd = ev => { pts.set(ev.pointerId, [ev.clientX, ev.clientY]); if (pts.size === 2) { const a = [...pts.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (this._grab) { this._grab.def.pointer(this._grab, 'up'); } return; } if (hit(ev, 'down')) { ev.stopPropagation(); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} cv.style.touchAction = 'none'; } };
        this._pm = ev => { if (pts.has(ev.pointerId)) pts.set(ev.pointerId, [ev.clientX, ev.clientY]); if (pts.size === 2 && pinch && this._grab) { const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (hit(ev, 'zoom', d / pinch)) { pinch = d; ev.stopPropagation(); this.cache.key = ''; this.render(true); } return; } if (this._grab && hit(ev, 'move')) { ev.stopPropagation(); ev.preventDefault(); this.cache.key = ''; this.render(true); } };
        this._pu = ev => { pts.delete(ev.pointerId); if (pts.size < 2) pinch = 0; if (this._grab && !pts.size) { hit(ev, 'up'); this._grab = null; cv.style.touchAction = ''; } };
        this._wh = ev => { if (hit(ev, 'zoom', ev.deltaY < 0 ? 1.1 : 1 / 1.1)) { ev.preventDefault(); ev.stopPropagation(); this.cache.key = ''; this.render(true); } };
        cv.addEventListener('pointerdown', this._pd); cv.addEventListener('pointermove', this._pm); cv.addEventListener('pointerup', this._pu); cv.addEventListener('pointercancel', this._pu); cv.addEventListener('wheel', this._wh, { passive: false });
      }
      this._onResize = () => this.resize();
      /* 並排／分割畫面切換時視窗會變大小：畫布在螢幕上的大小跟著變，解析度重新挑（不重排） */
      this._onWin = () => { if (this._wq) return; this._wq = setTimeout(() => { this._wq = 0; if (!this.dead && this.pickDpr() !== this.dpr) this.retier(); }, 150); };
      window.addEventListener('resize', this._onWin);
      if (!this.fixed && window.ResizeObserver && this.host) { this.ro = new ResizeObserver(this._onResize); this.ro.observe(this.own ? this.host : this.canvas); }
      if (this.themeOpt === 'auto' && window.MutationObserver && document.body) { /* body 的 class／style 常常在變（老師開始講話、拖曳畫板…），跟配色無關的變動不能觸發重新排版：
           先比對配色簽章，真的換主題才重排，而且併到下一格做 */
        this._tsig = K.themeSig(this.T);
        this.mo = new MutationObserver(() => { if (this._moq) return; this._moq = requestAnimationFrame(() => { this._moq = 0; if (this.dead || this.themeOpt !== 'auto') return; const T = K.resolveTheme('auto', this.host), g = K.themeSig(T); if (g !== this._tsig) { this._tsig = g; this.T = T; this.resize(); } }); }); this.mo.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] }); }
      if (window.IntersectionObserver && o.pauseOffscreen !== false) { this.io = new IntersectionObserver(es => { this.visible = es[es.length - 1].isIntersecting; if (this.visible) { if (this.wantPlay) this.play(); else this.render(true); } else if (this.playing) { this.pause(); this.wantPlay = true; } }); this.io.observe(this.canvas); }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!this.dead) { K.text.clearCache(); this.resize(); } });
      /* 列印／存 PDF：自動換成白底配色並停在最後一格 */
      this._bp = () => { this._printKeep = { t: this.t, theme: this.themeOpt }; this.setTheme('print'); this.seek(this.scene.duration); };
      this._ap = () => { if (this._printKeep) { this.setTheme(this._printKeep.theme); this.seek(this._printKeep.t); this._printKeep = null; } };
      if (o.print !== false) { window.addEventListener('beforeprint', this._bp); window.addEventListener('afterprint', this._ap); }
      if (o.autoplay !== false) this.play();
    }
    get Q() { return K.tiers[this.tier]; }
    get duration() { return this.scene.duration; }
    get warnings() { return this.scene.warnings; }
    get report() { return this.scene.report; }
    load(spec) {
      if (this.scene) this.scene.nodes.forEach(n => { if (n.def.dispose) n.def.dispose(n); });
      this.scene = new K.Scene(spec, { T: this.T, Q: this.Q, inset: this.o.inset });
      this.t = 0; this.released.clear(); this.resize();
    }
    size() {
      if (this.fixed) return this.fixed;
      const r = (this.own && this.host ? this.host : this.canvas).getBoundingClientRect();
      return [Math.max(120, Math.round(r.width) || 640), Math.max(90, Math.round(r.height) || 400)];
    }
    /* 畫布解析度：畫質等級的上限 × 目前在螢幕上被縮小的比例。
       並排模式或畫板縮小時，畫布在螢幕上只有原本的一部分大，照原解析度畫是白花像素 */
    pickDpr() {
      let d = Math.min(this.o.dpr || window.devicePixelRatio || 1, this.Q.dpr) * (this.o.scale || 1);
      if (this.fixed && !this.o.dpr && !this.o.scale && this.canvas.isConnected) { const r = this.canvas.getBoundingClientRect(), k = r.width / this.fixed[0]; if (k > 0.05 && k < 0.95) d = Math.max(0.75, Math.min(d, (window.devicePixelRatio || 1) * k)); }
      if (K.budget.dpr) d = Math.min(d, K.budget.dpr);
      return Math.round(d * 8) / 8;
    }
    resize() {
      if (this.dead) return;
      const [W, H] = this.size(), dpr = this.pickDpr();
      this.W = W; this.H = H; this.dpr = dpr;
      const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
      if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
      if (this.fixed) { this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px'; }
      this.scene.T = this.T; this.scene.Q = this.Q;
      this.scene.layout(W, H);
      const ns = this.scene.nodes;
      this.order = ns.map((n, i) => ({ n, i })).sort((a, b) => (a.n.space === b.n.space ? 0 : a.n.space === 'world' ? -1 : 1) || a.n.z - b.n.z || a.i - b.i).map(o => o.n);
      this.cache.key = ''; this.clean = false; this._prev = null;
      this.render(true);
    }
    /* 自動降畫質：只換畫布解析度與畫法，不重新排版（排版結果跟畫質無關），所以切換的那一格不會頓 */
    retier() {
      const dpr = this.pickDpr();
      if (dpr !== this.dpr) { this.dpr = dpr; this.canvas.width = Math.round(this.W * dpr); this.canvas.height = Math.round(this.H * dpr); }
      this.scene.Q = this.Q; if (this.scene.R) this.scene.R.Q = this.Q;
      this.cache.key = ''; this.clean = false; this._prev = null; this.render(true);
    }
    setTheme(th) { this.themeOpt = th; this.T = K.resolveTheme(th, this.host); this._tsig = K.themeSig(this.T); this.resize(); }
    setQuality(q) { if (q === 'auto') { this.auto = true; q = K.guessTier(); } else this.auto = false; if (K.tiers[q]) { this.tier = q; this.resize(); } }

    /* ---------- 播放控制 ---------- */
    play() { this.wantPlay = true; if (this.playing || this.dead) return this; if (this.t >= this.scene.duration - 1e-3) this.t = 0, this.released.clear(); this.playing = true; this.last = 0; if (this.pickDpr() !== this.dpr) this.retier(); this.kick(); return this; }
    pause() { this.playing = false; this.wantPlay = false; this.perfEmit(); return this; }
    seek(t) { this.t = U.clamp(t, 0, this.scene.duration); this.scene.steps.forEach(s => { if (s.t0 <= this.t) this.released.add(s.i); }); this.clean = false; this.render(true); return this; }
    /* 放行下一個等待中的步驟（語音講到這裡時呼叫）；沒有在等就跳到下一步開頭 */
    next() {
      const steps = this.scene.steps, cur = steps.find(s => s.cue && !this.released.has(s.i) && s.t0 >= this.t - 0.05);
      if (cur && Math.abs(cur.t0 - this.t) < 0.06) { this.released.add(cur.i); return this.play(); }
      const nx = steps.find(s => s.t0 > this.t + 0.05); if (nx) { steps.forEach(s => { if (s.t0 <= nx.t0) this.released.add(s.i); }); this.t = nx.t0; this.clean = false; }
      return this.play();
    }
    step(i) { const s = this.scene.steps[i]; if (s) { this.seek(s.t0); this.released.add(s.i); } return this; }
    replay() { this.t = 0; this.released.clear(); this.clean = false; return this.play(); }
    kick() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(ts => this.loop(ts)); }
    loop(ts) {
      this.raf = 0; if (this.dead || !this.playing) return;
      const Q = this.Q, s = this.st;
      /* 螢幕更新間隔（60／90／120Hz 都有）：取最近看到的最短間隔 */
      if (this._raw) { const rd = ts - this._raw; if (rd > 3 && rd < 60) this.vs = this.vs ? (rd < this.vs ? rd : this.vs * 0.97 + rd * 0.03) : rd; }
      this._raw = ts;
      const vs = this.vs || 16.7;
      /* 節拍：平常每次螢幕更新都畫；引擎自己畫不完就固定「每兩次畫一次」。
         固定節拍的 45／30 格看起來是順的，忽快忽慢的 50 格反而像卡頓 */
      if (Q.fps < 31) { if (this.last && ts - this.last < 1000 / Q.fps - 2) { this.kick(); return; } }
      else if (this.last && ++this._tick < Math.max(this.pace, K.budget.fps ? Math.round(1000 / K.budget.fps / vs) : 1)) { this.kick(); return; }
      this._tick = 0;
      const dt = this.last ? Math.min(100, ts - this.last) : 0, raw = this.last ? ts - this.last : 0; this.last = ts;
      let t = this.t + dt / 1000 * this.speed;
      /* 等待語音提示的步驟：停在它前面 */
      for (const st of this.scene.steps) if (st.cue && !this.released.has(st.i) && this.t <= st.t0 && t >= st.t0) { t = st.t0; this.t = t; this.playing = false; this.wantPlay = false; this.render(); this.perfEmit(); if (this.o.onCue) this.o.onCue(st.i, this); return; }
      const si = this.stepIndex(t);
      if (t >= this.scene.duration) { this.t = this.scene.duration; this.playing = false; this.wantPlay = false; this.render(true); this.perfEmit(); if (this.o.onEnd) this.o.onEnd(this); return; }
      this.t = t;
      if (si !== this._si) { this._si = si; if (this.o.onStep) this.o.onStep(si, this); }
      const d0 = performance.now(), drew = this.render(), own = performance.now() - d0;
      if (drew && raw > 0) {
        const want = Q.fps < 31 ? 1000 / Q.fps : vs * Math.max(this.pace, K.budget.fps ? Math.round(1000 / K.budget.fps / vs) : 1), late = raw > want * 1.6, pf = this.pf;
        if (!pf.n) pf.t0 = d0;
        const k = pf.n % 900; pf.dt[k] = raw; pf.dr[k] = own; pf.n++;
        if (late && own < want * 0.5) pf.out++;                 /* 這一格慢，但引擎自己只花一點點：是頁面其他東西拖慢的 */
        s.ema = s.ema ? s.ema * 0.9 + raw * 0.1 : raw;
        if (late) s.slow++; else s.slow = Math.max(0, s.slow - 1);
        /* 畫質監測：連續跟不上就降一級（少像素、少效果）；已經最低還跟不上，就把節拍放慢一拍換取穩定 */
        if (this.auto && s.slow > 12) {
          const i = K.tierOrder.indexOf(this.tier); s.slow = 0; s.ema = 0;
          if (i >= 0 && i < K.tierOrder.length - 1) { this.tier = K.tierOrder[i + 1]; s.downgrades++; this.retier(); if (this.o.onQuality) this.o.onQuality(this.tier, this); }
          else if (this.pace < 3 && Q.fps > 30) this.pace++;
        }
        else if (Q.fps > 30) { if (this.pace === 1 && s.drawMs > vs * 0.75 && s.drawn > 20) this.pace = 2; }
      }
      this.kick();
    }
    /* ---------- 流暢度記錄（真機上貼回來看的那一行）---------- */
    perf() {
      const pf = this.pf, n = Math.min(pf.n, 900), s = this.st; if (!n) return null;
      const a = Array.from(pf.dt.subarray(0, n)).sort((x, y) => x - y), d = pf.dr.subarray(0, n);
      let sum = 0, ds = 0, dm = 0, over = 0; for (let i = 0; i < n; i++) { sum += a[i]; ds += d[i]; if (d[i] > dm) dm = d[i]; if (a[i] > 34) over++; }
      const fo = this.canvas.closest && this.canvas.closest('foreignObject'), tot = s.partial + s.full;
      const r = { title: String(this.scene.spec && this.scene.spec.title || '').slice(0, 24), frames: n, fps: +(1000 / (sum / n)).toFixed(1), hz: Math.round(1000 / (this.vs || 16.7)), p95: Math.round(a[Math.floor(n * 0.95)]), worst: Math.round(a[n - 1]), over33: +(over / n * 100).toFixed(1),
        drawAvg: +(ds / n).toFixed(1), drawMax: +dm.toFixed(1), outside: +(pf.out / Math.max(1, pf.n) * 100).toFixed(1), tier: this.tier, dpr: +this.dpr.toFixed(2), px: [this.canvas.width, this.canvas.height], pace: this.pace, partial: tot ? Math.round(s.partial / tot * 100) : 0, downgrades: s.downgrades, host: fo ? 'svg' : 'html', split: K.splitView(), actors: this.scene.nodes.length };
      r.verdict = r.over33 < 3 ? '順' : (r.drawAvg > 1000 / r.hz * 0.6 || r.outside < r.over33 * 0.5) ? '引擎畫太慢' : '引擎外拖慢';
      r.line = 'Kinema｜' + r.title + '｜' + r.fps + ' 格/秒（螢幕 ' + r.hz + 'Hz，每 ' + r.pace + ' 次畫一格）｜卡頓格 ' + r.over33 + '%｜最慢 ' + r.worst + 'ms｜引擎每格 ' + r.drawAvg + 'ms（最多 ' + r.drawMax + '）｜引擎外拖慢 ' + r.outside + '%｜' + r.tier + ' ' + r.px[0] + '×' + r.px[1] + '｜局部重畫 ' + r.partial + '%｜降級 ' + r.downgrades + '｜' + r.actors + ' 個物件｜' + r.host + (r.split ? '｜並排' : '') + (K.budget.fps || K.budget.quality || K.budget.dpr ? '｜預算 ' + JSON.stringify(K.budget) : '') + '｜判斷：' + r.verdict;
      return r;
    }
    perfEmit() {
      if (this.pf.n < 30) return; const r = this.perf(); this.pf.n = 0; this.pf.out = 0; if (!r) return;
      K.perfLog.push(r); if (K.perfLog.length > 40) K.perfLog.shift();
      try { if (this.o.onPerf) this.o.onPerf(r, this); if (K.onPerf) K.onPerf(r, this); } catch (e) {}
    }
    stepIndex(t) { const s = this.scene.steps; let k = -1; for (let i = 0; i < s.length; i++) if (s[i].t0 <= t) k = i; return k; }

    /* ---------- 繪圖 ---------- */
    render(force) {
      if (this.dead || !this.order) return false;
      const sc = this.scene, Q = this.Q; let t = this.t;
      if (Q.snap) { /* static：只顯示每一步完成後的畫面（像投影片） */ let s = 0; if (t >= sc.intro) s = sc.intro; for (const st of sc.steps) if (t >= st.t1) s = st.t1; else if (t >= st.t0) s = Math.max(s, st.t0); t = t >= sc.duration ? sc.duration : s; }
      const cam0 = sc.camNode, camActive = cam0.activeAt(t);
      const anyActive = camActive || sc.nodes.some(n => n.activeAt(t));
      if (!force && !anyActive && this.clean && (!Q.snap || this._snapT === t)) { this.st.skipped++; return false; }
      const t0 = performance.now();
      sc.evaluate(t); this._snapT = t;
      const cam = sc.camAt(), ctx = this.ctx, order = this.order;
      /* 靜止前綴 → 快取 */
      let k = 0;
      if (!camActive && this.o.cache !== false) {
        const stat = n => !n.activeAt(t) && !n.def.live && n.deps.every(id => { const d = sc.byId[id]; return !d || (!d.activeAt(t) && d.deps.every(i2 => { const d2 = sc.byId[i2]; return !d2 || !d2.activeAt(t); })); });
        while (k < order.length && stat(order[k])) k++;
      }
      /* 快取（靜止前綴）要不要重建 */
      let useCache = false, rebuilt = false; const c = this.cache;
      if (k >= 3 && anyActive) {
        let sig = 0; for (let i = 0; i < k; i++) { const n = order[i]; for (const s of n.spans) if (s[1] < t) sig++; }
        const key = k + '|' + sig + '|' + this.canvas.width + 'x' + this.canvas.height;
        if (!c.canvas) c.canvas = document.createElement('canvas');
        if (c.key !== key) {
          if (c.canvas.width !== this.canvas.width || c.canvas.height !== this.canvas.height) { c.canvas.width = this.canvas.width; c.canvas.height = this.canvas.height; }
          const cc = c.canvas.getContext('2d'); cc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); cc.clearRect(0, 0, this.W, this.H);
          this.drawRange(cc, 0, k, cam); c.key = key; rebuilt = true;
        } else this.st.cacheHits++;
        useCache = true;
      }
      /* 只重畫有變動的區域（髒矩形）：每一格要清、要貼、要畫的像素從整張畫布變成一小塊。
         這是平板上最大的省法——整張 2560×1600 每格清一次，光清除就會掉格。
         算不準的情況（鏡頭在動、強制重畫、火花這種畫在框外的東西、剛換快取）就整張重畫，寧可慢不要留殘影。 */
      let dirty = null;
      if (!force && !camActive && !rebuilt && this.o.dirty !== false && this._prev && this._prevFull === false) {
        const PAD = 30; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, full = false; const cur = [];
        const add = r => { if (r[0] < x0) x0 = r[0]; if (r[1] < y0) y0 = r[1]; if (r[2] > x1) x1 = r[2]; if (r[3] > y1) y1 = r[3]; };
        for (let i = 0; i < order.length && !full; i++) {
          const n = order[i]; if (i < k && useCache) continue;
          const moving = n.activeAt(t) || (n.def.live && anyActive) || n.deps.some(id => { const d = sc.byId[id]; return d && (d.activeAt(t) || d.deps.some(i2 => { const d2 = sc.byId[i2]; return d2 && d2.activeAt(t); })); });
          if (!moving) continue;
          if (n.def.internal || n.def.noFit || n.def.fullDirty || (n.st.bk > 0 && n.st.bk <= 1)) { full = true; break; }
          if (!n.visible()) continue;
          const r = sc.rectOf(n, cam); add(r); cur.push(r);
          if (n.label && n.space === 'world') { const lr = sc.labelRect(n, cam); add(lr); cur.push(lr); }
        }
        if (!full) { for (const r of this._prev) add(r); this._prev = cur; if (x1 > x0) { x0 = Math.max(0, Math.floor(x0 - PAD)); y0 = Math.max(0, Math.floor(y0 - PAD)); x1 = Math.min(this.W, Math.ceil(x1 + PAD)); y1 = Math.min(this.H, Math.ceil(y1 + PAD)); if ((x1 - x0) * (y1 - y0) < this.W * this.H * 0.85) dirty = [x0, y0, x1 - x0, y1 - y0]; } else dirty = [0, 0, 0, 0]; }
      }
      if (!dirty) {
        /* 整張重畫，並記下這一格會動的東西的位置，下一格才知道要清哪裡 */
        const cur = []; let ok = !camActive;
        if (ok) for (let i = 0; i < order.length; i++) { const n = order[i]; if (!n.visible()) continue; if (n.def.internal || n.def.noFit || n.def.fullDirty) { if (n.activeAt(t)) { ok = false; break; } continue; } if (n.st.bk > 0) { ok = false; break; } const r = sc.rectOf(n, cam); cur.push(r); if (n.label && n.space === 'world') cur.push(sc.labelRect(n, cam)); }
        this._prev = ok ? cur : null; this._prevFull = ok ? false : true;
      }
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (dirty && dirty[2] <= 0) { /* 沒有任何看得見的東西在動 */ }
      else {
        if (dirty) { ctx.save(); ctx.beginPath(); ctx.rect(dirty[0], dirty[1], dirty[2], dirty[3]); ctx.clip(); ctx.clearRect(dirty[0], dirty[1], dirty[2], dirty[3]); this.st.partial++; this.st.area = (this.st.area || 0) * 0.9 + (dirty[2] * dirty[3]) / (this.W * this.H) * 0.1; }
        else { ctx.clearRect(0, 0, this.W, this.H); this.st.full++; }
        if (this.o.background) { ctx.fillStyle = this.o.background === true ? this.T.bg : this.o.background; ctx.fillRect(0, 0, this.W, this.H); }
        if (useCache) {
          const d = this.dpr;
          if (dirty) { const sx = Math.floor(dirty[0] * d), sy = Math.floor(dirty[1] * d), sw = Math.min(c.canvas.width - sx, Math.ceil(dirty[2] * d) + 1), sh = Math.min(c.canvas.height - sy, Math.ceil(dirty[3] * d) + 1); ctx.setTransform(1, 0, 0, 1, 0, 0); if (sw > 0 && sh > 0) ctx.drawImage(c.canvas, sx, sy, sw, sh, sx, sy, sw, sh); ctx.setTransform(d, 0, 0, d, 0, 0); }
          else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c.canvas, 0, 0); ctx.setTransform(d, 0, 0, d, 0, 0); }
          this.drawRange(ctx, k, order.length, cam, dirty);
        } else this.drawRange(ctx, 0, order.length, cam, dirty);
        if (dirty) ctx.restore();
      }
      this.clean = !anyActive;
      const s = this.st; s.drawn++; s.drawMs = s.drawMs ? s.drawMs * 0.9 + (performance.now() - t0) * 0.1 : performance.now() - t0;
      return true;
    }
    drawRange(ctx, i0, i1, cam, dirty) {
      const sc = this.scene, Z = sc.zones.stage, pen = sc.pen; let clipped = false;
      for (let i = i0; i < i1; i++) {
        const n = this.order[i]; if (!n.visible()) continue;
        if (dirty && !n.def.internal && !n.def.noFit) { const r = sc.rectOf(n, cam), g = 34; let x0 = r[0] - g, y0 = r[1] - g, x1 = r[2] + g, y1 = r[3] + g; if (n.label && n.space === 'world') { const lr = sc.labelRect(n, cam); x0 = Math.min(x0, lr[0] - g); y0 = Math.min(y0, lr[1] - g); x1 = Math.max(x1, lr[2] + g); y1 = Math.max(y1, lr[3] + g); } if (x1 < dirty[0] || y1 < dirty[1] || x0 > dirty[0] + dirty[2] || y0 > dirty[1] + dirty[3]) continue; }
        const world = n.space === 'world';
        if (world && !clipped) { ctx.save(); ctx.beginPath(); ctx.rect(Z[0] - 3, Z[1] - 3, Z[2] - Z[0] + 6, Z[3] - Z[1] + 6); ctx.clip(); clipped = true; }
        if (!world && clipped) { ctx.restore(); clipped = false; }
        this.drawNode(ctx, n, cam, pen);
      }
      if (clipped) ctx.restore();
    }
    drawNode(ctx, n, cam, pen) {
      const st = n.st, sc = this.scene; let u = 1;
      ctx.save(); ctx.globalAlpha = U.clamp(st.op, 0, 1);
      if (n.space === 'flow') { const b = n.box(), k = n.fk * st.s; ctx.translate(n.fx + st.dx * n.fk, n.fy + st.dy * n.fk); ctx.scale(k, k); ctx.translate(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); }
      else {
        ctx.translate(cam.ox + cam.z * cam.s * (st.x + st.dx), cam.oy - cam.z * cam.s * (st.y * sc.ys + st.dy));
        if (st.rot) ctx.rotate(-st.rot * RAD);
        if (n.unit === 'world') { const k = cam.z * cam.s * st.s; ctx.scale(k, k); u = cam.s; }
        else { const k = cam.z * st.s, pv = n.pivot(); ctx.scale(k, k); ctx.translate(-pv[0], -pv[1]); }
      }
      n.def.draw(n, pen.begin(ctx, n, u, this.dpr));
      ctx.restore();
      if (n.label && n.space === 'world' && st.p > 0.4) {
        const r = sc.labelRect(n, cam), L = n.label;
        ctx.save(); ctx.globalAlpha = U.clamp(st.op, 0, 1); ctx.translate(r[0], r[1]); ctx.scale(cam.z, cam.z);
        K.text.draw(ctx, L.box, 0, 0, U.win(st.p, 0.4, 1), { color: K.color(this.T, n.spec.labelColor || st.color), col: c => K.color(this.T, c), mode: this.Q.write });
        ctx.restore();
      }
      if (st.bk > 0 && st.bk < 1) { /* 粒子噴發 */
        const r = sc.rectOf(n, cam), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, k = st.bk, N = this.Q.fx ? 28 : 12, cols = ['yellow', 'blue', 'green', 'red', 'teal', 'gold'], e = 1 - Math.pow(1 - k, 3), rad = Math.max(r[2] - r[0], r[3] - r[1]) * 0.35 + 30;
        ctx.save(); ctx.globalAlpha = (1 - k) * (1 - k * 0.3);
        for (let i = 0; i < N; i++) { const a = i * 2.39996 + 0.5, v = rad + 70 * ((i * 37) % 10) / 10, x = cx + Math.cos(a) * v * e, y = cy + Math.sin(a) * v * e + 90 * k * k, sz = 2.4 + (i % 3) * 1.1; ctx.fillStyle = K.color(this.T, cols[i % cols.length]); ctx.beginPath(); if (i % 2) ctx.arc(x, y, sz, 0, 6.2832); else { ctx.translate(x, y); ctx.rotate(a + k * 6); ctx.rect(-sz, -sz * 0.6, sz * 2, sz * 1.2); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); } ctx.fill(); }
        ctx.restore();
      }
      if (st.glow > 0.01) { /* 強調外框 */
        let r = sc.rectOf(n, cam); const g = 7, c = K.color(this.T, 'accent');
        if (st.gpart != null && n.def.partBox && n.space === 'flow') { const pb = n.def.partBox(n, st.gpart); if (pb) { const b = n.box(), k = n.fk * st.s, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, x = n.fx + st.dx * n.fk, y = n.fy + st.dy * n.fk; r = [x + (pb[0] - cx) * k, y + (pb[1] - cy) * k, x + (pb[2] - cx) * k, y + (pb[3] - cy) * k]; } }
        ctx.save(); ctx.globalAlpha = st.glow; ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 2.5;
        const p = K.geom.rect(r[0] - g, r[1] - g, r[2] - r[0] + 2 * g, r[3] - r[1] + 2 * g, Math.min(12, this.T.radius + 4));
        ctx.globalAlpha = st.glow * 0.1; ctx.fill(p.p2d); ctx.globalAlpha = st.glow; ctx.stroke(p.p2d); ctx.restore();
      }
    }
    stats() { const s = this.st; return { pace: this.pace, hz: Math.round(1000 / (this.vs || 16.7)), tier: this.tier, fps: s.ema ? Math.round(1000 / s.ema) : 0, drawMs: +s.drawMs.toFixed(2), drawn: s.drawn, skipped: s.skipped, cacheHits: s.cacheHits, downgrades: s.downgrades, pixels: this.canvas.width * this.canvas.height }; }
    toDataURL(type) { return this.canvas.toDataURL(type || 'image/png'); }
    destroy() {
      try { this.perfEmit(); } catch (e) {} this.dead = true; this.playing = false; if (this.raf) cancelAnimationFrame(this.raf); if (this._moq) cancelAnimationFrame(this._moq);
      if (K._players) K._players.delete(this); if (this.scene) this.scene.nodes.forEach(n => { if (n.def.dispose) n.def.dispose(n); });
      const cv = this.canvas; cv.removeEventListener('pointerdown', this._pd); cv.removeEventListener('pointermove', this._pm); cv.removeEventListener('pointerup', this._pu); cv.removeEventListener('pointercancel', this._pu); cv.removeEventListener('wheel', this._wh);
      if (this.ro) this.ro.disconnect(); if (this.mo) this.mo.disconnect(); if (this.io) this.io.disconnect();
      window.removeEventListener('resize', this._onWin); window.removeEventListener('beforeprint', this._bp); window.removeEventListener('afterprint', this._ap);
      if (this.own && this.canvas.parentNode) this.canvas.remove();
    }
  }
  K.Player = Player;
  /* 流暢度記錄：每段動畫播完（或停下來等語音）記一筆。K.perfText() 給使用者整段複製 */
  K.perfLog = []; K.onPerf = null;
  /* 效能預算：App 知道自己處在吃緊的狀況（並排模式、另一半正在手寫）時呼叫。
     Kinema.setBudget({ fps: 45, quality: 'mid', dpr: 1.25 })；Kinema.setBudget(null) 還原。正在播的動畫立刻套用，不重排 */
  K.budget = {};
  /* 是不是在並排／分割畫面裡（觸控裝置上視窗明顯比螢幕小） */
  K.splitView = () => { try { const sc = window.screen, a = sc.width * sc.height; return (navigator.maxTouchPoints || 0) > 0 && a > 0 && window.innerWidth * window.innerHeight < a * 0.7; } catch (e) { return false; } };
  K.setBudget = function (b) {
    K.budget = b || {}; K.quality = K.budget.quality || null;
    K._players.forEach(p => { if (p.dead) return; if (!p.o.quality || p.o.quality === 'auto') { const q = K.budget.quality; if (q && q !== 'auto' && K.tiers[q]) { p.auto = false; p.tier = q; } else { p.auto = true; p.tier = K.guessTier(); } } p.pace = 1; p.retier(); });
  };
  K.perfText = () => K.perfLog.map(r => r.line).join('\n');

  /* ================= 對外的三個入口 ================= */
  /* 1. 互動播放：Kinema.play(容器或 canvas, 場景, 選項) */
  K.play = (target, spec, o) => new Player(target, spec, o);

  /* 2. 靜態圖（講義／PDF 用）：回傳畫好的 canvas。t 預設 'end'（全部畫完的樣子），也可以給秒數或 {step:i} */
  K.still = function (spec, o) {
    o = o || {}; const W = o.width || 800, H = o.height || 500, c = document.createElement('canvas');
    const p = new Player(c, spec, { width: W, height: H, theme: o.theme || 'auto', quality: 'high', dpr: o.scale || 2, autoplay: false, background: o.background, pauseOffscreen: false, print: false, cache: false });
    let t = p.scene.duration; if (typeof o.t === 'number') t = o.t; else if (o.t && o.t.step != null && p.scene.steps[o.t.step]) t = p.scene.steps[o.t.step].t1;
    p.seek(t); const out = p.canvas, rep = p.report, warn = p.warnings; p.dead = true;
    out.kinema = { report: rep, warnings: warn };
    return out;
  };
  /* 預熱：App 啟動後閒置時呼叫一次。先把排版、文字量測、JIT 都跑過，第一個場景出現時就不會頓。
     也可以丟一個「等一下要畫的場景」進來，連它用到的文字一起量好。 */
  K.warm = function (spec, o) {
    try {
      o = o || {}; const c = document.createElement('canvas'), sp = spec || { title: '預熱 $x^2$', actors: [{ id: 'g', type: 'ground' }, { id: 'b', type: 'ball', at: [0, 0.3], label: '$m$' }, { id: 't', type: 'text', text: '文字 **重點** $\\frac{a}{b}$' }], steps: [{ caption: '字幕', do: [{ show: 'all' }, { move: 'b', by: [2, 0] }] }] };
      const p = new Player(c, sp, { width: o.width || 900, height: o.height || 504, theme: o.theme || 'auto', autoplay: false, pauseOffscreen: false, print: false, cache: false }); p.seek(p.duration * 0.5); p.seek(p.duration); p.destroy(); return true;
    } catch (e) { return false; }
  };
  K.toPNG = (spec, o) => K.still(spec, o).toDataURL('image/png');

  /* 3. 嵌在講義／文章裡：捲到看得見才開始播，點一下重播；列印時自動變成白底靜態圖 */
  K.embed = function (el, spec, o) {
    o = Object.assign({ autoplay: false }, o);
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el.style.height && !el.clientHeight) el.style.height = Math.round((el.clientWidth || 640) * (o.ratio || 0.6)) + 'px';
    const p = new Player(el, spec, o); p.seek(p.duration);   /* 還沒播之前先顯示完成圖，不會是空白 */
    let started = false;
    if (window.IntersectionObserver) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting && !started) { started = true; p.replay(); io.disconnect(); } }, { threshold: 0.5 }); io.observe(p.canvas); }
    p.canvas.style.cursor = 'pointer'; p.canvas.title = '點一下重播';
    p.canvas.addEventListener('click', () => p.replay());
    return p;
  };
  /* 4. 邊生成邊播放：模型的 JSON 還沒寫完就開始演。
        const s = Kinema.stream(容器, 選項);  每收到一段文字 s.push(片段)；寫完 s.end()
        規則：場景要照「title → actors → steps」的順序寫（預設就是）。每多一個「完整的步驟」就接著演，
        已經演過的不會重來。回傳物件上的 player 是目前的播放器，spec 是目前解析到的場景。 */
  /* 解析還沒寫完（串流中）的 JSON：補上還沒關的括號。也順便修模型常犯的括號錯：
     兩個右括號寫反（{"par":["b","c"}] → ]}）就對調；其他對不上的右括號先補上該關的；根本沒開過的右括號就丟掉 */
  K.partialJSON = function (txt) {
    const i0 = txt.indexOf('{'); if (i0 < 0) return null; txt = txt.slice(i0);
    const st = []; let str = false, esc = false, out = '', cut = -1, cutSt = '';
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (str) { out += ch; if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') str = false; continue; }
      if (ch === '"') { str = true; out += ch; }
      else if (ch === '{' || ch === '[') { st.push(ch === '{' ? '}' : ']'); out += ch; }
      else if (ch === '}' || ch === ']') {
        if (!st.includes(ch)) continue;
        const top = st[st.length - 1];
        if (top !== ch && st[st.length - 2] === ch) { let j = i + 1; while (j < txt.length && /\s/.test(txt[j])) j++; if (txt[j] === top) { out += top + ch; st.pop(); st.pop(); i = j; cut = out.length; cutSt = st.slice().reverse().join(''); if (!st.length) break; continue; } }   /* "c"}] 寫反成 "c"]} */
        while (st.length && st[st.length - 1] !== ch) out += st.pop();
        st.pop(); out += ch; cut = out.length; cutSt = st.slice().reverse().join(''); if (!st.length) break;
      } else out += ch;
    }
    if (cut < 0) return null;
    try { return JSON.parse(out.slice(0, cut) + cutSt); } catch (e) { return null; }
  };
  K.stream = function (target, o) {
    o = o || {}; let buf = '', nSteps = 0, done = false;
    const S = { player: null, spec: null, text: () => buf,
      push(chunk) {
        buf += chunk; const spec = K.partialJSON(buf); if (!spec || !spec.actors || !spec.steps) return S;
        let full = false; try { JSON.parse(buf.slice(buf.indexOf('{'))); full = true; } catch (e) {}
        if (!full && !done) spec.steps = spec.steps.slice(0, -1);       /* 最後一個步驟可能還沒寫完，先不演 */
        const steps = spec.steps; if (!steps.length || steps.length <= nSteps) return S;
        nSteps = steps.length; S.spec = spec;
        const p = S.player;
        if (!p) { S.player = new Player(target, spec, Object.assign({}, o, { autoplay: o.autoplay !== false })); if (o.onstep) o.onstep(nSteps, S); return S; }
        const t = p.t, was = p.wantPlay || p.t >= p.scene.duration - 1e-3, rel = new Set(p.released);
        p.load(spec); p.released = rel; p.seek(t); if (was && o.autoplay !== false && !p.playing) p.play();
        if (o.onstep) o.onstep(nSteps, S); return S;
      },
      end() { done = true; S.push(''); if (!S.player) { const spec = K.partialJSON(buf); if (spec && spec.actors) { S.spec = spec; S.player = new Player(target, spec, o); } } if (o.onend) o.onend(S); return S; } };
    return S;
  };
})(Kinema);
