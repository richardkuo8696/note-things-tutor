/* Kinema — 語文元件包：國文（詩詞直排、文言注釋）、英文（句子成分、字根字首、時態時間軸）、語言學（句法樹、母音圖）、外語（動詞變化表、五十音、韓文拼音） */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num;
  K.defPack('chinese', { name: '國文', keys: ['國文', '國語', '文言', '文言文', '白話', '古文', '詩詞', '新詩', '古詩', '填詞', '唐詩', '宋詞', '絕句', '律詩', '押韻', '韻腳', '對仗', '平仄', '注釋', '翻譯', '修辭', '譬喻', '轉化', '借代', '論語', '孟子', '莊子', '史記', '作者', '課文', '成語', '字義', '虛字', 'chinese', 'poem', 'poetry', 'classical chinese'],
    tip: '詩詞用 poem（直排、韻腳由程式標出），文言文逐字注釋用 gloss，文章結構用通用 hierarchy／mindmap，修辭比較用 cards。' });
  K.defPack('english', { name: '英文', keys: ['英文', '英語', '文法', '句型', '主詞', '動詞', '受詞', '補語', '修飾', '子句', '關係代名詞', '分詞', '不定詞', '時態', '現在完成', '過去完成', '進行式', '被動', '假設語氣', '單字', '字根', '字首', '字尾', '詞性', '學測英文', '多益', '托福', '雅思', 'english', 'grammar', 'tense', 'present perfect', 'subject', 'verb', 'object', 'clause', 'prefix', 'suffix', 'root', 'vocabulary'],
    tip: '句子結構用 sentence（標 S/V/O/C/M 成分），單字拆解用 wordparts，時態用 tenses（時間軸由程式畫）。其他外語也可用這些。' });
  K.defPack('linguistics', { name: '語言學', keys: ['語言學', '句法', '句法樹', '樹狀圖', '詞組', '名詞片語', '動詞片語', '音韻', '音標', '國際音標', '母音', '子音', '發音部位', '構詞', '語意', '語用', 'linguistics', 'syntax', 'syntax tree', 'phrase structure', 'phonetics', 'phonology', 'ipa', 'vowel', 'consonant', 'morphology'],
    tip: '句法結構用 syntaxtree（括號表示法，程式排版），母音位置用 vowelchart，構詞用 wordparts。' });
  K.defPack('foreign', { name: '外語（日、韓、西、法、德…）', keys: ['日文', '日語', '五十音', '平假名', '片假名', '韓文', '韓語', '諺文', '西班牙文', '西文', '法文', '法語', '德文', '德語', '義大利文', '葡萄牙文', '俄文', '動詞變化', '變位', '陰性', '陽性', '冠詞', '敬語', 'japanese', 'hiragana', 'katakana', 'korean', 'hangul', 'spanish', 'french', 'german', 'italian', 'conjugation', 'gender', 'article'],
    tip: '動詞變化用 conjugation（給各人稱的形式，詞尾由程式自動找出並上色），日文假名用 kana，韓文拼字用 hangul（字母組合由程式算），句子成分與單字拆解可用英文包的 sentence、wordparts。' });

  /* ---------- poem ---------- */
  const PUNC = /[，。、；：？！,.;:?!]/;
  D_('poem', {
    subject: 'chinese', doc: '詩詞：直排（由右到左）或橫排，每句一行，偶數句句尾的韻腳由程式標色；可在某些字旁加注解',
    props: { text: "全文，用，。分句：'床前明月光，疑是地上霜。舉頭望明月，低頭思故鄉。'", title: '題目', author: '作者', vertical: 'false＝橫排（預設直排）', notes: "{'疑':'懷疑、好像', '霜':'白色的霜'}（字或詞旁的小注）", rhyme: 'false＝不標韻腳' },
    keys: "'line1'…、'rhyme'、注解的字",
    build(n, D, s) {
      const S = D.S, lines = String(s.text || '床前明月光，疑是地上霜。舉頭望明月，低頭思故鄉。').split(PUNC).map(t => t.trim()).filter(Boolean).slice(0, 16), vt = s.vertical !== false, notes = s.notes || {}, cs = S * 1.6, col = S * 2.6;
      const maxL = Math.max(...lines.map(l => [...l].length)), NL = lines.length;
      const pos = (li, ci) => vt ? [-(li) * col, ci * cs] : [ci * cs, li * col * 0.9];
      if (s.title || s.author) { const t = (s.title ? String(s.title) : '') + (s.author ? '　' + s.author : ''); if (vt) { [...t].forEach((ch, i) => D.text(ch, col * 1.1, i * cs * 0.8, { size: 0.9, c: 'grey', weight: i < String(s.title || '').length ? 700 : 400, solo: true })); } else D.text(t, 0, -col * 0.8, { size: 0.95, ax: 0, c: 'grey', weight: 700 }); }
      const rhymeCh = []; lines.forEach((l, li) => { D.stage(); D.key('line' + (li + 1)); [...l].forEach((ch, ci) => { const [x, y] = pos(li, ci), last = ci === [...l].length - 1, rh = s.rhyme !== false && last && (li % 2 === 1 || (li === 0 && NL >= 4 && /[ā-ǜ]/.test('') )); if (rh) { D.key('rhyme'); D.circle(x, y, cs * 0.52, { c: 'red', lw: 2, f: 'red', fa: 0.12 }); D.key('line' + (li + 1)); rhymeCh.push(ch); } D.text(ch, x, y, { size: 1.15, weight: 500, solo: true }); }); D.key(null); });
      D.stage(); const flat = lines.join(''); Object.keys(notes).slice(0, 8).forEach((w, k) => { let li = -1, ci = -1; lines.forEach((l, i) => { const j = l.indexOf(w); if (j >= 0 && li < 0) { li = i; ci = [...l.slice(0, j)].length; } }); if (li < 0) return; const len = [...w].length, [x0, y0] = pos(li, ci), [x1, y1] = pos(li, ci + len - 1); D.key(w);
        if (vt) { D.line(x0 + cs * 0.62, y0 - cs * 0.45, x1 + cs * 0.62, y1 + cs * 0.45, { c: 'blue', lw: 2 }); const nt = String(notes[w]); [...nt].slice(0, 12).forEach((ch, i) => D.text(ch, x0 + cs * 0.62 + S * 0.55, y0 - cs * 0.3 + i * S * 0.72, { size: 0.62, c: 'blue', solo: true })); }
        else { D.line(x0 - cs * 0.45, y0 + cs * 0.55, x1 + cs * 0.45, y1 + cs * 0.55, { c: 'blue', lw: 2 }); D.text(String(notes[w]), (x0 + x1) / 2, y0 + cs * 0.62, { size: 0.62, ay: 0, c: 'blue' }); } D.key(null); void k; }); void flat;
      if (rhymeCh.length && s.rhyme !== false) D.foot('韻腳：' + rhymeCh.join('、') + (NL === 4 ? '（絕句）' : NL === 8 ? '（律詩）' : ''), { size: 0.78, c: 'red', gap: 0.7 });
      void maxL;
    }
  });

  /* ---------- gloss ---------- */
  D_('gloss', {
    subject: 'chinese', doc: '文言文逐字注釋：原文橫排，指定的字詞底下畫線並用引線把解釋排在下方（自動錯開不重疊），最後可附白話翻譯',
    props: { text: "原文 '學而時習之，不亦說乎'", notes: "{'時':'按時', '習':'複習', '說':'同「悅」，高興'}", translation: '白話翻譯（選用）' },
    keys: '注釋的字詞、"translation"',
    build(n, D, s) {
      const S = D.S, t = String(s.text || '學而時習之，不亦說乎'), notes = s.notes || {}, chars = [...t], cw = S * 1.5, rowN = Math.min(18, chars.length), rows = Math.ceil(chars.length / rowN);
      const P = i => [(i % rowN) * cw, Math.floor(i / rowN) * S * 7]; chars.forEach((ch, i) => { const [x, y] = P(i); D.text(ch, x, y, { size: 1.2, solo: true }); });
      D.stage(); const used = new Set(), items = [];
      Object.keys(notes).slice(0, 10).forEach((w, k) => { let j = -1, from = 0; while ((j = t.indexOf(w, from)) >= 0) { const st = [...t.slice(0, j)].length; if (![...Array([...w].length).keys()].some(q => used.has(st + q))) break; from = j + 1; } if (j < 0) return; const st = [...t.slice(0, j)].length, len = [...w].length; for (let q = 0; q < len; q++) used.add(st + q); const [x0, y0] = P(st), [x1] = P(st + len - 1); const c = pk.col(k); D.key(w); D.line(x0 - cw * 0.45, y0 + S * 0.85, x1 + cw * 0.45, y0 + S * 0.85, { c, lw: 2.2 }); D.key(null); items.push({ w, x: (x0 + x1) / 2, y: y0 + S * 0.9, c, note: String(notes[w]) }); });
      D.stage(); const lanes = []; items.sort((a, b) => a.x - b.x).forEach(q => { const str = q.w + '：' + q.note, [w] = D.measure(str, { size: 0.72 }); let lane = 0; while ((lanes[lane] || []).some(([a, b]) => q.x - w / 2 < b + S * 0.4 && q.x + w / 2 > a - S * 0.4)) lane++; (lanes[lane] = lanes[lane] || []).push([q.x - w / 2, q.x + w / 2]); const ly = q.y + S * 0.9 + lane * S * 1.25; D.key(q.w); D.line(q.x, q.y, q.x, ly - S * 0.1, { c: q.c, lw: 1 }); D.text(str, q.x, ly, { size: 0.72, ay: 0, c: q.c }); D.key(null); });
      if (s.translation) { D.stage(); D.key('translation'); D.foot('譯：' + String(s.translation), { size: 0.8, maxW: Math.max(S * 16, rowN * cw), c: 'ink', gap: 1 }); D.key(null); } void rows;
    }
  });

  /* ---------- sentence ---------- */
  const ROLE = { S: ['主詞', 'blue'], V: ['動詞', 'red'], O: ['受詞', 'green'], IO: ['間接受詞', 'teal'], DO: ['直接受詞', 'green'], C: ['補語', 'purple'], M: ['修飾語', 'gold'], A: ['副詞', 'gold'], CONJ: ['連接詞', 'grey'], X: ['', 'grey'] };
  D_('sentence', {
    subject: 'english', doc: '句子成分分析：每個詞組底下標上主詞 S、動詞 V、受詞 O、補語 C、修飾 M（顏色區分），修飾語可畫箭頭指向被修飾的詞；可放句型名稱。任何語言都適用',
    props: { parts: "[['The tall boy','S'], ['gave','V'], ['me','IO'], ['a book','DO'], ['yesterday','M']]", pattern: "句型名稱（選用）'S + V + IO + DO'", mods: "修飾關係 [[修飾語序號, 被修飾序號]]（從 0 開始）", translation: '翻譯（選用）' },
    keys: '詞組文字',
    also: ['foreign', 'linguistics'],
    build(n, D, s) {
      const S = D.S, P = arr(s.parts || [['I', 'S'], ['love', 'V'], ['music', 'O']]).slice(0, 12).map(p => Array.isArray(p) ? [String(p[0]), String(p[1] || 'X').toUpperCase()] : [String(p), 'X']); let x = 0; const box = [];
      P.forEach(([w, r], i) => { const R = ROLE[r] || ROLE.X, c = R[1], tag = r + (R[0] ? ' ' + R[0] : ''), [ww] = D.measure(w, { size: 1.15 }), [wt] = D.measure(tag, { size: 0.66, weight: 700 }), tw = Math.max(ww, wt), cx = x + tw / 2; D.key(w); D.text(w, cx, 0, { size: 1.15, c: 'ink', weight: 500 }); D.line(cx - ww / 2, S * 0.95, cx + ww / 2, S * 0.95, { c, lw: 3 }); D.text(tag, cx, S * 1.25, { size: 0.66, ay: 0, c, weight: 700 }); D.key(null); box.push([cx - ww / 2, cx + ww / 2]); x += tw + S * 0.75; });
      const mods = arr(s.mods); if (mods.length) { D.stage(); mods.slice(0, 6).forEach(([a, b], k) => { if (!box[a] || !box[b]) return; const xa = (box[a][0] + box[a][1]) / 2, xb = (box[b][0] + box[b][1]) / 2, h = S * (1.6 + k * 0.6 + Math.abs(a - b) * 0.25); D.curve([[xa, -S * 0.8], [(xa + xb) / 2, -S * 0.8 - h], [xb, -S * 0.8]], { c: 'gold', lw: 1.6 }); D.arrow(xb + (xa - xb) * 0.04, -S * 0.8 - h * 0.18, xb, -S * 0.75, { c: 'gold', lw: 1.6, head: 7 }); }); }
      if (s.pattern) D.foot('句型：' + String(s.pattern), { size: 0.85, weight: 700, c: 'teal', gap: 0.9 });
      if (s.translation) D.foot(String(s.translation), { size: 0.78, c: 'grey', gap: s.pattern ? 0.3 : 0.9 });
    }
  });

  /* ---------- wordparts ---------- */
  D_('wordparts', {
    subject: 'english', doc: '單字拆解：字首、字根、字尾分色方塊，各自的意思寫在下方，合起來的意思寫在最下面；可附同字根的其他單字',
    props: { word: "'unbelievable'", parts: "[['un','不','prefix'], ['believ','相信','root'], ['able','能夠…的','suffix']]", meaning: "整個字的意思 '難以置信的'", related: "同字根單字 ['believer','disbelief']" },
    keys: "'prefix'、'root'、'suffix'",
    also: ['foreign', 'linguistics'],
    build(n, D, s) {
      const S = D.S, P = arr(s.parts || [['un', '不', 'prefix'], ['believ', '相信', 'root'], ['able', '能夠…的', 'suffix']]).slice(0, 6), CC = { prefix: 'blue', root: 'red', suffix: 'green' }, NM = { prefix: '字首', root: '字根', suffix: '字尾' }; let x = 0;
      P.forEach(([pt, mean, kind], i) => { const k = String(kind || (i === 0 && P.length > 1 ? 'prefix' : i === P.length - 1 && P.length > 1 ? 'suffix' : 'root')), c = CC[k] || 'purple', [w] = D.measure(String(pt), { size: 1.5, weight: 700 }), bw = Math.max(w + S * 1, D.measure(String(mean), { size: 0.75 })[0] + S * 0.6); D.stage(); D.key(k); D.rect(x, -S * 1.2, bw, S * 2.4, 6, { c, lw: 2, f: c, fa: 0.15 }); D.text(String(pt), x + bw / 2, 0, { size: 1.5, weight: 700, c, solo: true }); D.text(NM[k] || '', x + bw / 2, -S * 1.5, { size: 0.62, ay: 1, c: 'grey' }); D.text(String(mean), x + bw / 2, S * 1.6, { size: 0.75, ay: 0, c }); D.key(null); x += bw + (i < P.length - 1 ? S * 0.9 : 0); if (i < P.length - 1) D.text('+', x - S * 0.45, 0, { size: 1, c: 'grey' }); });
      D.stage(); D.foot((s.word ? String(s.word) + ' = ' : '') + String(s.meaning || ''), { size: 1.05, weight: 700, c: 'ink', gap: 1 }); if (arr(s.related).length) D.foot('同字根：' + arr(s.related).slice(0, 6).join('、'), { size: 0.75, c: 'grey', gap: 0.3 });
    }
  });

  /* ---------- tenses ---------- */
  const TN = { 'simple present': ['現在簡單式', 'now', 'habit'], 'present continuous': ['現在進行式', 'now', 'span'], 'present perfect': ['現在完成式', 'past-now', 'arrow'], 'present perfect continuous': ['現在完成進行式', 'past-now', 'wave'], 'simple past': ['過去簡單式', 'past', 'point'], 'past continuous': ['過去進行式', 'past', 'span'], 'past perfect': ['過去完成式', 'pastpast', 'arrow'], 'simple future': ['未來簡單式', 'future', 'point'], 'future continuous': ['未來進行式', 'future', 'span'], 'future perfect': ['未來完成式', 'now-future', 'arrow'] };
  D_('tenses', {
    subject: 'english', doc: '時態時間軸：過去、現在、未來一條線，每個時態的動作範圍（一點、持續、從過去到現在）由程式畫在軸上並附例句；可同時比較幾個時態',
    props: { tenses: "['simple past', 'present perfect']（英文名稱）", examples: "例句 {'present perfect':'I have lived here for 3 years.'}" },
    keys: '時態名稱',
    build(n, D, s) {
      const S = D.S, L = arr(s.tenses || ['simple past', 'present perfect']).map(t => String(t).toLowerCase()).filter(t => TN[t]).slice(0, 4), W = S * 16, X = { pastpast: W * 0.12, past: W * 0.3, now: W * 0.55, future: W * 0.82 }, ex = s.examples || {};
      L.forEach((t, i) => { const y = i * S * 3.6, [zh, where, shape] = TN[t], c = pk.col(i); D.arrow(0, y, W + S * 0.6, y, { c: 'grey', lw: 1.6, head: 8 }); D.line(X.now, y - S * 0.5, X.now, y + S * 0.5, { c: 'ink', lw: 2 }); if (i === 0) { D.text('過去', X.past, y - S * 2.2, { size: 0.68, ay: 1, c: 'grey' }); D.text('現在', X.now, y - S * 2.2, { size: 0.68, ay: 1, c: 'grey' }); D.text('未來', X.future, y - S * 2.2, { size: 0.68, ay: 1, c: 'grey' }); }
        D.stage(); D.key(t); const seg = (a, b) => { D.line(a, y, b, y, { c, lw: 6, op: 0.7 }); }; const xa = where === 'past-now' ? X.past - W * 0.12 : where === 'now-future' ? X.now : X[where] || X.now;
        if (shape === 'point') D.dot(X[where], y, S * 0.35, c); else if (shape === 'span') seg(X[where] - W * 0.08, X[where] + W * 0.08); else if (shape === 'habit') [-2, -1, 0, 1, 2].forEach(k => D.dot(X.now + k * W * 0.06, y, S * 0.2, c)); else if (shape === 'arrow') { const xb = where === 'pastpast' ? X.past : where === 'now-future' ? X.future : X.now; if (where === 'pastpast') { D.dot(X.pastpast, y, S * 0.3, c); D.line(X.past, y - S * 0.5, X.past, y + S * 0.5, { c: 'ink', lw: 1.4, dash: [3, 3] }); } D.arrow(where === 'pastpast' ? X.pastpast : xa, y, xb, y, { c, lw: 4, head: 11 }); } else { const pts = []; for (let k = 0; k <= 30; k++) { const xx = xa + (X.now - xa) * k / 30; pts.push([xx, y + Math.sin(k * 1.3) * S * 0.25]); } D.poly(pts, false, { c, lw: 3 }); }
        D.text(zh + '　' + t, 0, y - S * 0.7, { size: 0.75, ax: 0, ay: 1, weight: 700, c }); if (ex[t]) D.text(String(ex[t]), W, y + S * 0.7, { size: 0.7, ax: 1, ay: 0, c: 'ink' }); D.key(null); });
    }
  });

  /* ---------- syntaxtree ---------- */
  function parseBr(t) { let i = 0; const s = String(t).trim(); function node() { while (s[i] === ' ') i++; if (s[i] === '[') { i++; let lab = ''; while (i < s.length && !/[\s\[\]]/.test(s[i])) lab += s[i++]; const kids = []; for (;;) { while (s[i] === ' ') i++; if (s[i] === ']') { i++; break; } if (i >= s.length) break; if (s[i] === '[') kids.push(node()); else { let w = ''; while (i < s.length && !/[\[\]]/.test(s[i])) w += s[i++]; w = w.trim(); if (w) kids.push({ lab: w, leaf: true, kids: [] }); } } return { lab, kids }; } let w = ''; while (i < s.length && !/[\[\]]/.test(s[i])) w += s[i++]; return { lab: w.trim(), leaf: true, kids: [] }; } return node(); }
  D_('syntaxtree', {
    subject: 'linguistics', doc: "句法樹：用括號表示法 '[S [NP the cat] [VP sat [PP on [NP the mat]]]]'，程式排版（字都在最底下一排、節點在子節點正上方）",
    props: { tree: '括號表示法字串', triangle: 'true＝最底層的詞組用三角形省略' },
    keys: '節點標籤，例 "VP"',
    also: ['english', 'foreign'],
    build(n, D, s) {
      const S = D.S, T = parseBr(s.tree || '[S [NP the cat] [VP sat [PP on [NP the mat]]]]'); let lx = 0, depth = 0;
      const lay = (nd, d) => { depth = Math.max(depth, d); if (nd.leaf) { const [w] = D.measure(nd.lab, { size: 0.95 }); nd.x = lx + w / 2; lx += w + S * 0.9; nd.d = d; return; } nd.kids.forEach(k => lay(k, d + 1)); if (!nd.kids.length) { nd.x = lx; lx += S * 1.5; } else nd.x = (nd.kids[0].x + nd.kids[nd.kids.length - 1].x) / 2; nd.d = d; };
      lay(T, 0); const dy = S * 2.2, leafY = depth * dy;
      const hh = D.measure('Ag', { size: 0.95 })[1] / 2 + 3, draw = (nd, st) => { const y = nd.leaf ? leafY : nd.d * dy; if (!nd.leaf) { D.key(nd.lab); D.text(nd.lab, nd.x, y, { size: 0.95, weight: 700, c: 'blue' }); D.key(null); nd.kids.forEach(k => { const ky = k.leaf ? leafY : k.d * dy; D.line(nd.x, y + hh, k.x, ky - hh, { c: 'grey', lw: 1.4 }); draw(k, st + 1); }); } else D.text(nd.lab, nd.x, y, { size: 0.95, c: 'ink', solo: true }); };
      draw(T, 0);
    }
  });

  /* ---------- vowelchart ---------- */
  const VW = { i: [0, 0, 0], y: [0, 0, 1], 'ɨ': [0.5, 0, 0], 'ʉ': [0.5, 0, 1], 'ɯ': [1, 0, 0], u: [1, 0, 1], 'ɪ': [0.2, 0.18, 0], 'ʏ': [0.26, 0.18, 1], 'ʊ': [0.82, 0.18, 1], e: [0, 1 / 3, 0], 'ø': [0, 1 / 3, 1], 'ɘ': [0.5, 1 / 3, 0], 'ɤ': [1, 1 / 3, 0], o: [1, 1 / 3, 1], 'ə': [0.5, 0.5, 0], 'ɛ': [0, 2 / 3, 0], 'œ': [0, 2 / 3, 1], 'ɜ': [0.5, 2 / 3, 0], 'ʌ': [1, 2 / 3, 0], 'ɔ': [1, 2 / 3, 1], 'æ': [0, 0.85, 0], 'ɐ': [0.5, 0.83, 0], a: [0, 1, 0], 'ɑ': [1, 1, 0], 'ɒ': [1, 1, 1] };
  D_('vowelchart', {
    subject: 'linguistics', doc: '國際音標母音圖（梯形）：前／央／後、高／中／低，圓唇在右；給要標的母音（或語言 english 預設一組），位置由程式查表放好',
    props: { vowels: "['i','ɪ','e','æ','ʌ','ɑ','ɔ','u']（不給＝全部）", hl: '要強調的母音', lang: "'english'＝標出英語母音" },
    keys: '母音符號',
    build(n, D, s) {
      const S = D.S, W = S * 13, H = S * 10, P = (bx, hy) => { const left = hy * W * 0.4; return [left + bx * (W - left), hy * H]; };
      const corners = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)]; D.poly(corners, true, { c: 'ink', lw: 2 }); [1 / 3, 2 / 3].forEach(h => { const a = P(0, h), b = P(1, h); D.line(a[0], a[1], b[0], b[1], { c: 'grey', lw: 1 }); }); const m0 = P(0.5, 0), m1 = P(0.5, 1); D.line(m0[0], m0[1], m1[0], m1[1], { c: 'grey', lw: 1 });
      [['前', 0], ['央', 0.5], ['後', 1]].forEach(([t, b]) => { const p = P(b, 0); D.text(t, p[0], -S * 1.3, { size: 0.75, ay: 1, c: 'grey' }); }); [['高（閉）', 0], ['中高', 1 / 3], ['中低', 2 / 3], ['低（開）', 1]].forEach(([t, h]) => { const p = P(0, h); D.text(t, p[0] - S * 1.8, p[1], { size: 0.7, ax: 1, c: 'grey' }); });
      const EN = ['i', 'ɪ', 'e', 'ɛ', 'æ', 'ə', 'ʌ', 'ɑ', 'ɔ', 'o', 'ʊ', 'u', 'ɜ'], list = arr(s.vowels).length ? arr(s.vowels) : s.lang === 'english' ? EN : Object.keys(VW), hl = arr(s.hl).map(String);
      D.stage(); list.forEach(v => { const q = VW[v]; if (!q) return; const p = P(q[0], q[1]), x = p[0] + (q[2] ? S * 0.6 : -S * 0.6), on = hl.includes(v); D.key(v); D.dot(p[0], p[1], S * 0.1, 'ink'); D.text(v, x, p[1], { size: 1.0, c: on ? 'red' : q[2] ? 'purple' : 'blue', weight: on ? 700 : 500, bg: true }); D.key(null); });
      D.foot('藍＝不圓唇　紫＝圓唇（同位置成對時，左不圓、右圓）', { size: 0.7, c: 'grey', gap: 0.7 });
    }
  });

  /* ---------- conjugation ---------- */
  D_('conjugation', {
    subject: 'foreign', doc: '動詞變化表：給動詞與各人稱（可多個時態欄）的形式，程式自動找出共同詞幹，把變化的詞尾上色，一眼看出規則',
    props: { verb: "'hablar'", lang: "'西班牙文'", persons: "['yo','tú','él/ella','nosotros','vosotros','ellos']", forms: "{'現在式':['hablo','hablas','habla','hablamos','habláis','hablan'], '過去式':[…]}", meaning: "'說'" },
    keys: '時態名稱',
    build(n, D, s) {
      const S = D.S, P = arr(s.persons || ['yo', 'tú', 'él/ella', 'nosotros', 'vosotros', 'ellos']).map(String), F = s.forms || { 現在式: ['hablo', 'hablas', 'habla', 'hablamos', 'habláis', 'hablan'] }, T = Object.keys(F).slice(0, 4);
      const pw = Math.max(...P.map(p => D.measure(p, { size: 0.85 })[0])) + S * 1, cws = T.map(t => Math.max(D.measure(t, { size: 0.85, weight: 700 })[0], ...arr(F[t]).map(f => D.measure(String(f), { size: 1 })[0])) + S * 1.4), rh = S * 1.5, W = pw + cws.reduce((a, b) => a + b, 0);
      D.text(String(s.verb || 'hablar') + (s.meaning ? '（' + s.meaning + '）' : '') + (s.lang ? '　' + s.lang : ''), 0, -rh * 1.2, { size: 1.1, ax: 0, weight: 700 });
      D.rect(0, -rh * 0.5, W, rh * (P.length + 1), 4, { c: 'grey', lw: 1.4 }); D.line(0, rh * 0.5, W, rh * 0.5, { c: 'grey', lw: 1.4 });
      P.forEach((p, i) => D.text(p, S * 0.5, rh * (i + 1), { size: 0.85, ax: 0, c: 'grey' }));
      let x = pw; T.forEach((t, j) => { const forms = arr(F[t]).map(String); let pre = forms[0] || ''; forms.forEach(f => { let k = 0; while (k < pre.length && k < f.length && pre[k] === f[k]) k++; pre = pre.slice(0, k); }); D.stage(); D.key(t); D.text(t, x + cws[j] / 2, 0, { size: 0.85, weight: 700, c: pk.col(j) }); forms.slice(0, P.length).forEach((f, i) => { const stem = f.slice(0, pre.length), end = f.slice(pre.length), [w1] = D.measure(stem, { size: 1 }), [w2] = D.measure(end, { size: 1, weight: 700 }), x0 = x + cws[j] / 2 - (w1 + w2) / 2; D.text(stem, x0, rh * (i + 1), { size: 1, ax: 0, c: 'ink', solo: true }); D.text(end, x0 + w1, rh * (i + 1), { size: 1, ax: 0, weight: 700, c: 'red', solo: true }); }); D.key(null); D.line(x, -rh * 0.5, x, rh * (P.length + 0.5), { c: 'grey', lw: 1 }); x += cws[j]; });
      D.foot('紅色＝隨人稱變化的詞尾（共同詞幹由程式找出）', { size: 0.7, c: 'grey', gap: 0.6 });
    }
  });

  /* ---------- kana ---------- */
  const KR = ['', 'k', 's', 't', 'n', 'h', 'm', 'y', 'r', 'w'], KV = ['a', 'i', 'u', 'e', 'o'];
  const HIRA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもや　ゆ　よらりるれろわ　　　を', KATA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤ　ユ　ヨラリルレロワ　　　ヲ';
  const ROMA = { si: 'shi', ti: 'chi', tu: 'tsu', hu: 'fu' };
  D_('kana', {
    subject: 'foreign', doc: '日文五十音表（平假名或片假名），羅馬拼音由程式產生；可強調某幾行（例 か行）或某些字',
    props: { kind: "'hira' 平假名（預設）｜'kata' 片假名｜'both'", rows: "只顯示某幾行 ['a','k','s']（選用）", hl: "強調的字 ['し','つ']", romaji: 'false＝不標拼音' },
    keys: "行名，例 'k'（か行）",
    build(n, D, s) {
      const S = D.S, kind = s.kind || 'hira', rows = arr(s.rows).length ? arr(s.rows).map(r => { r = String(r).toLowerCase().replace(/行$/, ''); const J = { 'あ': 'a', 'か': 'k', 'さ': 's', 'た': 't', 'な': 'n', 'は': 'h', 'ま': 'm', 'や': 'y', 'ら': 'r', 'わ': 'w' }; if (J[r[0]]) r = J[r[0]]; if (r.length > 1 && r !== 'a') r = r[0]; return r === 'a' ? '' : r; }) : KR,   /* 'ka'、'か行' 都當成 k 行 */ hl = arr(s.hl).map(String), cw = S * (kind === 'both' ? 3.2 : 2.4), rh = S * 2.4;
      KV.forEach((v, j) => D.text(v, (j + 0.5) * cw + S * 1.6, -S * 0.2, { size: 0.75, ay: 1, c: 'grey' }));
      rows.forEach((r, i) => { const ri = KR.indexOf(r); if (ri < 0) return; D.stage(); D.key(r || 'a'); D.text((r || '—') + (r ? '' : ''), S * 0.8, (i + 0.5) * rh, { size: 0.75, c: 'grey' });
        KV.forEach((v, j) => { const h = HIRA[ri * 5 + j], k = KATA[ri * 5 + j]; if (!h || h === '　') return; const x = (j + 0.5) * cw + S * 1.6, y = (i + 0.5) * rh, on = hl.includes(h) || hl.includes(k), rm = ROMA[r + v] || (r === '' ? v : r + v);
          D.rect(x - cw / 2 + 2, y - rh / 2 + 2, cw - 4, rh - 4, 4, { c: on ? 'red' : 'grey', lw: on ? 2 : 0.8, f: on ? 'red' : null, fa: 0.12 });
          D.text(kind === 'kata' ? k : kind === 'both' ? h + ' ' + k : h, x, y - (s.romaji === false ? 0 : S * 0.3), { size: 1.15, solo: true, c: on ? 'red' : 'ink' }); if (s.romaji !== false) D.text(rm, x, y + S * 0.7, { size: 0.6, c: 'grey', solo: true }); }); D.key(null); });
      if (!arr(s.rows).length) { D.stage(); const y = (rows.length + 0.5) * rh, x = 0.5 * cw + S * 1.6; D.rect(x - cw / 2 + 2, y - rh / 2 + 2, cw - 4, rh - 4, 4, { c: 'grey', lw: 0.8 }); D.text(kind === 'kata' ? 'ン' : kind === 'both' ? 'ん ン' : 'ん', x, y - S * 0.3, { size: 1.15, solo: true }); D.text('n', x, y + S * 0.7, { size: 0.6, c: 'grey', solo: true }); }
    }
  });

  /* ---------- hangul ---------- */
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  const RM = { CHO: ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'], JUNG: ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'], JONG: ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'] };
  D_('hangul', {
    subject: 'foreign', doc: '韓文拼字：每個字拆成初聲＋中聲（＋終聲）字母，或把字母組成字（用 Unicode 規則由程式算），附羅馬拼音',
    props: { word: "要拆解的韓文 '한국어'", build: "要組合的字母 [['ㅎ','ㅏ','ㄴ']]（選用）" },
    keys: '每個字',
    build(n, D, s) {
      const S = D.S; let syl = [];
      if (arr(s.build).length) syl = arr(s.build).slice(0, 6).map(b => { const c = CHO.indexOf(b[0]), j = JUNG.indexOf(b[1]), f = b[2] ? JONG.indexOf(b[2]) : 0; return c >= 0 && j >= 0 ? String.fromCharCode(0xAC00 + (c * 21 + j) * 28 + Math.max(0, f)) : '?'; });
      else syl = [...String(s.word || '한국어')].filter(ch => ch >= '가' && ch <= '힣').slice(0, 6);
      let x = 0; const rom = [];
      syl.forEach((ch, i) => { const k = ch.charCodeAt(0) - 0xAC00, c = Math.floor(k / 588), j = Math.floor((k % 588) / 28), f = k % 28, parts = [[CHO[c], '初聲', 'blue', RM.CHO[c]], [JUNG[j], '中聲', 'red', RM.JUNG[j]]].concat(f ? [[JONG[f], '終聲', 'green', RM.JONG[f]]] : []); rom.push(RM.CHO[c] + RM.JUNG[j] + RM.JONG[f]);
        D.key(ch); const w = S * 2.2 * parts.length; D.text(ch, x + w / 2, 0, { size: 2.4, weight: 700, solo: true }); D.text(rom[i], x + w / 2, -S * 2.1, { size: 0.7, ay: 1, c: 'grey' }); D.stage(); parts.forEach(([jm, nm, cc, r], q) => { const px = x + S * 1.1 + q * S * 2.2; D.line(x + w / 2, S * 1.5, px, S * 2.6, { c: 'grey', lw: 1 }); D.rect(px - S * 0.9, S * 2.7, S * 1.8, S * 1.8, 4, { c: cc, lw: 1.6, f: cc, fa: 0.12 }); D.text(jm, px, S * 3.6, { size: 1.2, solo: true, c: cc }); D.text(nm, px, S * 4.8, { size: 0.58, ay: 0, c: cc }); D.text(r || '（不發音）', px, S * 5.6, { size: 0.55, ay: 0, c: 'grey' }); }); D.key(null); x += w + S * 1.2; });
      D.foot('拼音：' + rom.join('-'), { size: 0.85, gap: 0.6, c: 'ink' });
    }
  });
})(Kinema);
