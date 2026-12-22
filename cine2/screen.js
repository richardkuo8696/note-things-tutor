/* cine2／screen.js：2D 引擎（MIX A 的 mixa/engine.html）當 3D 空間裡的一塊看板。
   完全沿用 2D 引擎的元件、排版、動畫，這裡只負責：放在哪、多大、進退場、跟哪一格同步。
   2D 引擎的畫面大小在載入時決定，所以「旁邊半版」和「全版」各開一個；沒用到的不開。 */
export class Screen {
  constructor(host, o = {}) { this.host = host; this.dark = !!o.dark; this.log = o.log || (() => {}); this.E = {}; this.mode = 'off'; this.rid = 0; this.wait = new Map(); this.fi = 0; this.frames = []; this.map = [];
    addEventListener('message', (e) => { const m = e.data || {}; for (const k in this.E) { const q = this.E[k]; if (e.source !== q.fr.contentWindow) continue; if (m.ev === 'ready') { q.ok = true; q.go(); } if (m.id && this.wait.has(m.id)) { const w = this.wait.get(m.id); this.wait.delete(m.id); w(m); } } }); }
  /* box＝看板在畫面上的位置（像素） */
  layout(side, full) { const j = JSON.stringify([side, full].map(b => [b.w | 0, b.h | 0])); const ch = j !== this._lj; this._lj = j; this.box = { side, full }; for (const k in this.E) { if (ch) this._kill(k); else this._pos(k); } if (ch && this.mode !== 'off') this.show(this.mode); }
  _kill(k) { this.E[k].fr.remove(); this.E[k].el.remove(); delete this.E[k]; }
  _pos(k) { const q = this.E[k], b = this.box[k]; q.el.style.left = b.x + 'px'; q.el.style.top = b.y + 'px'; q.el.style.width = b.w + 'px'; q.el.style.height = b.h + 'px'; const s = b.w / q.w; q.fr.style.width = q.w + 'px'; q.fr.style.height = q.h + 'px'; q.fr.style.transform = 'scale(' + s + ')'; }
  _get(k) { if (this.E[k]) return this.E[k]; const b = this.box[k], w = Math.round(Math.max(b.w, Math.min(645, b.w * 1.6))), h = Math.round(b.h * w / b.w), el = document.createElement('div'), fr = document.createElement('iframe'); el.className = 'scr ' + k; fr.title = '2D 看板'; fr.src = '../mixa/engine.html?nosub=1&w=' + w + '&h=' + h + (this.dark ? '&dk=1&lum=.09&bg=' + encodeURIComponent('#16191e') : ''); el.appendChild(fr); this.host.appendChild(el); let go; const p = new Promise(r => go = r), q = this.E[k] = { el, fr, w, h, ok: false, go, ready: p, n: -1, q: p }; this._pos(k); return q; }
  warm(k = 'side') { if (this.box) this._get(k); }
  _rpc(q, cmd, spec) { return new Promise((res) => { const id = 's' + (++this.rid); this.wait.set(id, res); q.fr.contentWindow.postMessage({ cmd, spec, id }, '*'); setTimeout(() => { if (this.wait.delete(id)) res({ error: '2D 看板沒有回應' }); }, 9000); }); }
  /* 所有格子的 2D 內容（索引跟整段一致，沒有 2D 的格子是空的） */
  /* 2D 引擎不接受空白的格子：只給它有面板的格子，map 記住整段第幾格對到 2D 的第幾格；中間收掉的面板記到下一個有面板的格子再收 */
  set(frames) { this.frames = []; this.map = []; let hide = []; for (const f of frames) { hide.push(...(f.hide || [])); if (f.panels.length) { this.frames.push({ say: f.say || '', show: f.show || {}, hide: this.frames.length ? hide : [], focus: f.focus || [] }); hide = []; } this.map.push(this.frames.length - 1); } if (this.mode !== 'off') this._push(this._get(this.mode)); }
  reset() { this.frames = []; this.map = []; this.fi = 0; this.show('off'); for (const k in this.E) { this.E[k].n = -1; } this.ver = (this.ver || 0) + 1; }
  _push(q) { const v = this.ver; q.q = q.q.then(async () => { if (v !== this.ver || q.gone || !this.frames.length) return; const n = this.frames.length, fi = Math.max(0, this.map[this.fi] == null ? 0 : this.map[this.fi]), sig = JSON.stringify(this.frames); if (q.sig !== sig || q.v !== v) { const first = q.v !== v; q.v = v; q.sig = sig; const r = await this._rpc(q, first ? 'play' : 'extend', { title: '', cue: true, frames: JSON.parse(sig) }); if (r.error) this.log('[2D] ' + r.error); q.n = n; if (first) q.at = 0; } if (q.at !== fi && fi < n) { q.fr.contentWindow.postMessage({ cmd: 'goto', fi }, '*'); q.at = fi; } }).catch(e => this.log('[2D] ' + e.message)); return q.q; }
  goto(fi) { this.fi = fi; if (this.mode !== 'off') { const q = this._get(this.mode); if ((this.map[fi] || 0) < (q.at || 0)) q.v = null; this._push(q); } }
  show(mode) { this.mode = mode; if (mode !== 'off') { const q = this._get(mode); this._push(q); requestAnimationFrame(() => q.el.classList.add('on')); } for (const k in this.E) if (k !== mode) this.E[k].el.classList.remove('on'); }
  theme(dark) { if (this.dark === dark) return; this.dark = dark; for (const k of Object.keys(this.E)) this._kill(k); if (this.mode !== 'off') this.show(this.mode); }
}
