/* Kinema — inspect：讓模型「看得到畫面」並且「照使用者說的改」
   1. player.snapshot()        → 目前畫面上實際畫了什麼（機器可讀）
      player.snapshotText()    → 同樣內容的精簡文字版，直接貼給模型
   2. Kinema.patch(spec, ops)  → 依 id 局部修改場景（改字、改色、移動、增刪演員、加步驟），回傳新場景
      player.patch(ops)        → 套用到正在播的畫面：不重來、不閃，回傳 {ok, errors, snapshot}
   操作（ops 陣列裡的每一項）：
     {"set":"id", "text":"新字", "color":"red", "at":[1,2], …任何屬性; null 代表刪掉該屬性}
     {"set":"樹id.節點", "v":10, "note":"根", "color":"gold"}     ← 改演員裡的某個部位（tree／heap／pqueue）
     {"add":{id,type,…}, "before":"某id"}     {"remove":"id"}
     {"title":"新標題"}   {"caption":[步驟編號, "新字幕"]}   {"addStep":{caption, do:[…]}}   {"removeStep":步驟編號} */
(function (K) {
  'use strict';
  const U = K.util, clone = o => JSON.parse(JSON.stringify(o)), R = v => Math.round(v);

  K.patch = function (spec, ops) {
    spec = clone(spec || {}); spec.actors = spec.actors || []; spec.steps = spec.steps || [];
    const errors = [], ids = () => spec.actors.map(a => a.id), find = id => spec.actors.find(a => String(a.id) === String(id));
    const missing = id => '找不到演員「' + id + '」（畫面上有：' + ids().join('、') + '）';
    U.arr(ops).forEach((op, oi) => {
      if (!op || typeof op !== 'object') { errors.push('ops[' + oi + '] 不是物件'); return; }
      if (op.set != null) {
        const ref = String(op.set), props = Object.assign({}, op); delete props.set;
        let a = find(ref), part = null;
        if (!a) { const i = ref.indexOf('.'); if (i > 0) { a = find(ref.slice(0, i)); part = ref.slice(i + 1); } }
        if (!a) { errors.push(missing(ref)); return; }
        if (part != null) { const d = K.actors[a.type]; if (!d || !d.patchPart) { errors.push('「' + a.id + '」（' + a.type + '）不能改單一部位，請直接改它的屬性'); return; } const r = d.patchPart(a, part, props); if (r !== true) errors.push(r || '「' + a.id + '」裡找不到「' + part + '」'); return; }
        Object.keys(props).forEach(k => { if (k === 'id' || k === 'type') return; if (props[k] === null) delete a[k]; else a[k] = props[k]; });
      } else if (op.add) {
        const a = op.add; if (!a.id || !a.type) { errors.push('add 要有 id 和 type'); return; } if (find(a.id)) { errors.push('已經有演員「' + a.id + '」，要改它請用 set'); return; }
        if (!K.actors[a.type]) { errors.push('沒有「' + a.type + '」這種演員'); return; }
        const bi = op.before != null ? spec.actors.findIndex(x => String(x.id) === String(op.before)) : -1; if (bi >= 0) spec.actors.splice(bi, 0, a); else spec.actors.push(a);
      } else if (op.remove != null) {
        const id = String(op.remove), i = spec.actors.findIndex(x => String(x.id) === id); if (i < 0) { errors.push(missing(id)); return; }
        spec.actors.splice(i, 1);
        const hits = v => U.arr(v).some(x => typeof x === 'string' && (x === id || x.split('.')[0] === id));
        spec.steps.forEach(s => { if (s && s.do) s.do = U.arr(s.do).filter(a => { const k = Object.keys(a)[0]; return !(k && hits(a[k])) && !hits(a.on); }); });
        spec.actors = spec.actors.filter(x => !(typeof x.on === 'string' && x.on === id) && !(typeof x.watch === 'string' && x.watch.split('.')[0] === id));
      } else if (op.title !== undefined) { if (op.title === null) delete spec.title; else spec.title = String(op.title); }
      else if (op.caption) { const s = spec.steps[+op.caption[0]]; if (!s) errors.push('沒有第 ' + op.caption[0] + ' 步（步驟從 0 開始，共 ' + spec.steps.length + ' 步）'); else s.caption = op.caption[1]; }
      else if (op.addStep) spec.steps.push(op.addStep);
      else if (op.removeStep != null) { if (!spec.steps[+op.removeStep]) errors.push('沒有第 ' + op.removeStep + ' 步'); else spec.steps.splice(+op.removeStep, 1); }
      else errors.push('ops[' + oi + ']：看不懂 ' + JSON.stringify(op).slice(0, 60) + '（可用：set、add、remove、title、caption、addStep、removeStep）');
    });
    return { spec, errors };
  };

  const P = K.Player.prototype;
  P.patch = function (ops) {
    const r = K.patch(this.scene.spec, ops), atEnd = this.t >= this.scene.duration - 0.05, t = this.t, oldDur = this.scene.duration, added = U.arr(ops).some(o => o && o.addStep), rel = new Set(this.released), was = this.playing;
    const v = K.validate ? K.validate(r.spec) : { errors: [] };
    if (v.errors && v.errors.length) return { ok: false, errors: r.errors.concat(v.errors), snapshot: this.snapshot() };     /* 改壞了就不套用，畫面維持原樣 */
    this.load(r.spec); this.released = rel;
    if (added) { this.seek(Math.min(oldDur, this.scene.duration)); this.play(); }       /* 新步驟：從原本的結尾接著演 */
    else { this.seek(atEnd ? this.scene.duration : Math.min(t, this.scene.duration)); if (was && !atEnd) this.play(); }
    return { ok: !r.errors.length, errors: r.errors, snapshot: this.snapshot() };
  };

  P.snapshot = function () {
    const sc = this.scene, cam = sc.camAt(), steps = sc.steps, t = this.t;
    let si = -1; steps.forEach(s => { if (s.t0 <= t + 1e-6) si = s.i; });
    const rectOf = n => { const r = sc.rectOf(n, cam); return [R(r[0]), R(r[1]), R(r[2] - r[0]), R(r[3] - r[1])]; };
    const actors = sc.nodes.filter(n => !n.sys && String(n.id)[0] !== '@').map(n => {
      const vis = n.visible(), o = { id: n.id, type: n.type, visible: vis };
      if (vis) o.rect = rectOf(n);
      const props = {}; Object.keys(n.spec).forEach(k => { if (k !== 'id' && k !== 'type') props[k] = n.spec[k]; }); o.props = props;
      if (n.st.color && n.st.color !== n.spec.color) o.color = n.st.color;
      if (n.st.glow > 0.5) o.framed = n.st.gpart != null ? String(n.st.gpart) : true;
      if (vis && n.def.parts && n.space === 'flow') {
        const b = n.box(), k = n.fk * n.st.s, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, x = n.fx + n.st.dx * n.fk, y = n.fy + n.st.dy * n.fk;
        o.parts = n.def.parts(n).map(p => ({ id: p.id, kind: p.kind, rect: [R(x + (p.r[0] - cx) * k), R(y + (p.r[1] - cy) * k), R((p.r[2] - p.r[0]) * k), R((p.r[3] - p.r[1]) * k)] }));
      }
      if (vis && n.def.readState) o.state = n.def.readState(n);
      return o;
    });
    const rep = sc.report || { errors: [], soft: [] };
    return { size: [this.W, this.H], theme: this.T.name || 'auto', t: +t.toFixed(2), duration: +sc.duration.toFixed(2), playing: this.playing, step: si, steps: steps.length,
      title: sc.spec.title || null, caption: si >= 0 && sc.spec.steps[si] ? sc.spec.steps[si].caption || null : null, actors,
      problems: rep.errors.concat(rep.soft || [], sc.warnings || []), contrastFixes: sc.pen ? sc.pen.fixes | 0 : 0 };
  };
  P.snapshotText = function () {
    const s = this.snapshot(), L = [];
    L.push('畫面 ' + s.size[0] + '×' + s.size[1] + '｜第 ' + (s.step + 1) + '/' + s.steps + ' 步｜' + (s.playing ? '播放中' : '停在 ' + s.t + ' 秒') + (s.title ? '｜標題：' + s.title : '') + (s.caption ? '｜字幕：' + s.caption : ''));
    s.actors.forEach(a => {
      let line = '- ' + a.id + '（' + a.type + '）' + (a.visible ? '看得見，位置 x' + a.rect[0] + ' y' + a.rect[1] + ' 寬' + a.rect[2] + ' 高' + a.rect[3] : '還沒出現／已隱藏');
      const pj = JSON.stringify(a.props); line += '｜' + (pj.length > 260 ? pj.slice(0, 260) + '…' : pj);
      if (a.state) line += '｜現在：' + JSON.stringify(a.state);
      if (a.color) line += '｜顏色 ' + a.color; if (a.framed) line += '｜有外框' + (a.framed === true ? '' : '（' + a.framed + '）');
      L.push(line);
    });
    L.push(s.problems.length ? '問題：' + s.problems.join('；') : '版面檢查：沒有出界、沒有重疊、文字對比足夠');
    return L.join('\n');
  };
})(Kinema);
