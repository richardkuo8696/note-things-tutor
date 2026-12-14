/* Kinema — describe：給操作者（Sonnet／Opus／Gemini）的介面
   catalog()   所有演員與動作的清單（機器可讀）
   describe()  同一份清單的文字版，可直接放進系統提示
   validate()  先檢查場景：打錯的名稱、找不到的 id、超出版面、文字重疊 → 回傳看得懂的訊息讓模型自己修
   toolSchema() 給 function calling 用的工具宣告 */
(function (K) {
  'use strict';
  const COMMON = { id: '名稱（動作用它指定演員）', type: '演員種類', at: '[x,y] 世界座標', color: '主題色名：ink blue yellow green red teal gold purple grey（或 accent）', label: '標籤文字（位置由引擎決定，會避開其他東西）', labelAt: "強制標籤方位：'N' 'S' 'E' 'W' 'NE' 'NW' 'SE' 'SW'", labelColor: '標籤顏色', in: "'side'（側欄）｜'stage'（舞台）", show: 'false：開場先不出現，之後用 show 動作叫出來', hidden: '同 show:false', z: '前後順序', scale: '倍率', rot: '旋轉角度', opacity: '不透明度', size: '字級倍率', anchor: '對齊錨點', how: "進場方式 'write'｜'fade'｜'pop'" };
  const VCOMMON = { delay: '延後幾秒開始', dur: '秒', ease: '緩動' };
  const SUBJECTS = { common: '通用', calculus: '微積分', physics: '物理', logic: '數位邏輯', cs: '計概／程式', linalg: '線性代數', '3d': '立體（3D）' };
  K.subjects = SUBJECTS;

  K.catalog = function (subject) {
    /* subject 可以是一科（字串）或好幾科（陣列，學科元件包按需載入用）；通用演員一律包含 */
    const subs = subject == null || subject === '' ? null : [].concat(subject);
    const pick = d => !d.internal && (!subs || subs.includes(d.subject || 'common') || d.subject === 'common' || !d.subject || (d.also || []).some(x => subs.includes(x)));
    const actors = {}, verbs = {};
    Object.keys(K.actors).forEach(k => { const d = K.actors[k]; if (pick(d)) actors[k] = { subject: d.subject || 'common', doc: d.doc || '', props: d.props || {}, layout: d.space === 'flow' ? 'auto' : 'world' }; });
    Object.keys(K.verbs).forEach(k => { const d = K.verbs[k]; if (pick(d)) verbs[k] = { subject: d.subject || 'common', doc: d.doc || '', args: d.args || {} }; });
    return { version: K.version, actors, verbs, colors: K.colorNames, eases: Object.keys(K.ease) };
  };

  /* 文字版速查表（可放進系統提示；subject 可只取某一科＋通用，省 token） */
  K.describe = function (subject) {
    const c = K.catalog(subject), out = [];
    out.push('# Kinema 場景格式', '{ "title": "標題", "actors": [ {演員}, … ], "steps": [ { "caption": "字幕", "do": [ {動作}, … ] }, … ] }',
      '- 演員沒給 at 的圖表類（text、table、array…）由引擎自動排版；世界類（火車、座標軸…）用世界座標，鏡頭自動取景。',
      '- 沒被 show 點名的演員開場自動依序進場；要晚點出現就寫 "show": false，再用 {"show":"id"}。',
      '- 同一步的動作同時進行（自動錯開 0.14 秒）；步驟加 "seq": true 則一個接一個。步驟加 "wait":"cue" 會停住等 player.next()。',
      '- 顏色只能用色名：' + c.colors.join(' ') + '、accent。文字可用 $TeX$ 與 **強調**。', '');
    /* 學科元件包的用法提示（只放挑中的包） */
    const subs2 = subject == null ? Object.keys(K.packs || {}) : [].concat(subject);
    const tips = subs2.map(id => K.packs && K.packs[id] && K.packs[id].tip ? '- ' + K.packs[id].name + '：' + K.packs[id].tip : '').filter(Boolean);
    if (tips.length) out.push('## 學科元件包提示', ...tips, '');
    /* 學科表裡沒有的 subject 也要列出來（歸到「其他」），不能因為少登記一個學科就讓整組演員從說明書消失 */
    const bySub = (obj, title, fmt) => { const subs = Object.keys(SUBJECTS); Object.keys(K.packs || {}).forEach(k => { if (!subs.includes(k)) subs.push(k); }); Object.keys(obj).forEach(k => { const sb = obj[k].subject; if (!subs.includes(sb)) subs.push(sb); }); subs.forEach(s => { const ks = Object.keys(obj).filter(k => obj[k].subject === s); if (!ks.length) return; out.push('## ' + title + '：' + (SUBJECTS[s] || (K.packs && K.packs[s] && K.packs[s].name) || '其他')); ks.forEach(k => out.push(fmt(k, obj[k]))); out.push(''); }); };
    bySub(c.actors, '演員', (k, d) => '- **' + k + '**（' + (d.layout === 'auto' ? '自動排版' : '世界座標') + '）' + d.doc + '\n  ' + Object.keys(d.props).map(p => p + ': ' + d.props[p]).join('；'));
    bySub(c.verbs, '動作', (k, d) => '- **' + k + '** ' + d.doc + '\n  ' + Object.keys(d.args).map(p => p + ': ' + d.args[p]).join('；'));
    return out.join('\n');
  };

  const near = (w, list) => { let best = null, bd = 3; list.forEach(k => { const a = w.toLowerCase(), b = k.toLowerCase(); if (b.startsWith(a) || a.startsWith(b)) { best = k; bd = 0; return; } let d = Math.abs(a.length - b.length); for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) d++; if (d < bd) { bd = d; best = k; } }); return best; };

  /* validate(spec, {width, height}) → { ok, errors:[…], warnings:[…] }
     errors：一定要修（打錯種類、id 不存在、出界、文字重疊）；warnings：建議修（未知屬性、內容太擠、標籤蓋到東西） */
  K.validate = function (spec, o) {
    o = o || {}; const errors = [], warnings = [];
    if (!spec || typeof spec !== 'object') return { ok: false, errors: ['場景必須是物件 {title, actors, steps}'], warnings };
    try { if (K.hoistSets) K.hoistSets(spec); } catch (e) { }   /* 先做和 Scene 一樣的整理（hl 動作、設定變版本、示意圖不吃 at） */
    if (!Array.isArray(spec.actors) || !spec.actors.length) errors.push('actors 必須是非空陣列');
    const ids = new Set(), types = Object.keys(K.actors).filter(k => !K.actors[k].internal), verbs = Object.keys(K.verbs);
    (spec.actors || []).forEach((a, i) => {
      if (!a || typeof a !== 'object') { errors.push('actors[' + i + '] 不是物件'); return; }
      const t = a.type || 'text', d = K.actors[t];
      if (!d) { const s = near(String(t), types); errors.push('actors[' + i + ']：沒有「' + t + '」這種演員' + (s ? '，是不是 ' + s + '？' : '')); return; }
      if (a.id != null) { if (ids.has(a.id)) errors.push('演員 id 重複：' + a.id); ids.add(a.id); }
      Object.keys(a).forEach(k => { if (k !== '__vars' && !(k in COMMON) && !(d.props && k in d.props)) { const s = near(k, Object.keys(d.props || {}).concat(Object.keys(COMMON))); warnings.push('演員「' + (a.id || t) + '」（' + t + '）沒有屬性 ' + k + (s ? '，是不是 ' + s + '？' : '') + '（會被忽略）'); } });
      if (a.color && !/^#|^rgb/.test(a.color) && !K.colorNames.includes(String(a.color).toLowerCase()) && !['accent', 'accent2', 'white', 'black', 'muted', 'gray', 'orange', 'pink', 'cyan'].includes(String(a.color).toLowerCase())) warnings.push('演員「' + (a.id || t) + '」的顏色「' + a.color + '」不是主題色名（會用墨色）');
    });
    (spec.steps || []).forEach((s, si) => {
      if (!s || typeof s !== 'object') { errors.push('steps[' + si + '] 不是物件'); return; }
      (Array.isArray(s.do) ? s.do : s.do ? [s.do] : []).forEach((a, ai) => {
        if (!a || typeof a !== 'object') { errors.push('steps[' + si + '].do[' + ai + '] 不是物件'); return; }
        const v = Object.keys(a).find(k => K.verbs[k]);
        if (!v) { const k0 = Object.keys(a)[0] || '', s2 = near(k0, verbs); errors.push('steps[' + si + '].do[' + ai + ']：看不懂的動作 ' + JSON.stringify(a).slice(0, 60) + (s2 ? '，是不是 ' + s2 + '？' : '')); return; }
        const d = K.verbs[v];
        Object.keys(a).forEach(k => { if (k !== v && !(k in VCOMMON) && !(d.args && k in d.args) && v !== 'set') warnings.push('steps[' + si + '] 的 ' + v + ' 動作沒有參數 ' + k + '（會被忽略）'); });
      });
    });
    if (errors.length) return { ok: false, errors, warnings };
    /* 實際建一次場景並排版：出界、重疊、找不到 id 等問題都在這裡抓 */
    try {
      const T = K.resolveTheme(o.theme || 'deep'), sc = new K.Scene(JSON.parse(JSON.stringify(spec)), { T, Q: K.tiers.high, inset: o.inset });
      sc.layout(o.width || 900, o.height || 560); const rep = sc.report;
      sc.warnings.forEach(w => (/找不到|沒有|看不懂|不存在|追不上|已經空了/.test(w) ? errors : warnings).push(w));
      rep.errors.forEach(e => errors.push(e)); rep.soft.forEach(e => warnings.push(e));
      return { ok: !errors.length, errors, warnings, duration: +sc.duration.toFixed(2), steps: sc.steps.map(s => ({ start: +s.t0.toFixed(2), end: +s.t2.toFixed(2) })) };
    } catch (e) { errors.push('建立場景時出錯：' + (e && e.message || e)); return { ok: false, errors, warnings }; }
  };

  /* function calling 用的工具宣告（Gemini／Claude 都吃這種 JSON Schema） */
  K.toolSchema = function (subject) {
    return {
      name: 'animate',
      description: '在畫板上播放一段講解動畫。你只要決定「有哪些東西、發生什麼事」；長相、排版、配色、不重疊、動作手感都由引擎處理。\n' + K.describe(subject),
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: '標題（短）' },
          actors: { type: 'array', description: '畫面上的東西', items: { type: 'object', properties: { id: { type: 'string' }, type: { type: 'string', enum: Object.keys(K.catalog(subject).actors) } }, required: ['type'] } },
          steps: { type: 'array', description: '依序發生的事', items: { type: 'object', properties: { caption: { type: 'string', description: '這一步的字幕（一句話）' }, do: { type: 'array', items: { type: 'object' } }, seq: { type: 'boolean' }, hold: { type: 'number' }, wait: { type: 'string' } } } }
        },
        required: ['actors']
      }
    };
  };
})(Kinema);
