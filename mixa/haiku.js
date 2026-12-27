/* Haiku 上課測試版（12/27 Richard：「把測試版的模型改成 Haiku，給它的教法可以給更多、更詳細，每種圖怎麼用都寫得更完整，但還是要給它自由」）。
   只有 haiku.html 打開的分頁才載入，正式版和省錢版的提示一字不變。
   12/20 全 Haiku 的缺點：條件只講一半、電路接錯、把內部指令念出來、推導只剩公式卡、一次問兩題、少一層「為什麼」。這裡對應做四件事：
   1 GUIDE：教法標準、挑圖對照、電路接法範本、示範（固定，放快取）
   2 MAN：每一種圖的完整用法（kinds.txt，固定，放快取）；每段再提醒最合適的幾種
   3 備課：學生在聽的時候，先在背後把這一節和下一節想清楚（條件、算好的例子、試畫過的圖、為什麼），講的時候照著挑
   4 程式防呆：內部指令不念、一次只問一題 */
window.__mixHKlib = function (X) {
  'use strict';
  /* ── 圖的說明書 ── */
  const KD = [], KDN = {}; let sec = '';
  __KINDS__.split('\n').forEach(l => {
    if (!l || /^\/\//.test(l)) return; if (/^==/.test(l)) { sec = l; return; }
    const p = l.split('¦').map(x => x.trim()); if (p.length < 4) return; const i = p[0].indexOf('{');
    const names = (i < 0 ? p[0] : p[0].slice(0, i)).split('、');
    const kw = p[2] ? p[2].split(/\|(?![^(]*\))/).map(k => { const q = /^[A-Za-z][A-Za-z ?.\-]*$/.test(k) ? '(?<![A-Za-z])' + k + '(?![A-Za-z])' : k; try { return [new RegExp(q, 'i'), k.replace(/\(\?[!=<][^)]*\)|\[[^\]]*\]|[?.*{}()\\|,\d]/g, 'x').length]; } catch (e) { return null; } }).filter(Boolean) : [];
    const r = { i: KD.length, names, sig: p[0], use: p[1], kw, kwt: p[2].replace(/[^\u4e00-\u9fff]+/g, ' '), doc: p[3], sv: p[4] || '', sec, base: /基本/.test(sec), f: i < 0 ? [] : (p[0].slice(i).match(/[A-Za-z_][\w]*(?=\??°?[:,=|}\s])/g) || []) };
    KD.push(r); names.forEach(n => { KDN[n] = r; });
  });
  const MAN = (() => { let s = '', o = ''; KD.forEach(r => { if (r.sec !== s) { s = r.sec; o += '\n' + s.replace('＋', '更多：'); } o += '\n' + r.sig + '｜' + r.use + (r.doc ? '｜' + r.doc : ''); }); return o; })();
  /* 學生很少用課本名詞：關鍵字之外，再比對說明裡的字，越少見的兩個字連在一起越算數 */
  const STOP2 = /[的了是我你他這那很會要在有把跟和就都也嗎呢吧怎麼什個一不為老師請想]|比較|時候|以後|兩個|三個|東西|開始|可以|如果|因為|所以|直接|起來|出來|規則/;
  const bi = t => { const o = new Set(); (String(t || '').match(/[\u4e00-\u9fff]{2,}/g) || []).forEach(s => { for (let i = 0; i < s.length - 1; i++) { const b = s.slice(i, i + 2); if (!STOP2.test(b)) o.add(b); } }); (String(t || '').match(/[A-Za-z]{2,}/g) || []).forEach(w => o.add(w.toLowerCase())); return o; };
  const DB = KD.map(r => { const o = new Map(), put = (t, w) => bi(t).forEach(b => { if ((o.get(b) || 0) < w) o.set(b, w); }); put(r.doc.replace(/\{[^\u4e00-\u9fff]*\}/g, ' '), .5); put(r.use, .9); put(r.kwt, 1); put(r.sv, 1.5); return o; }), DF = {};
  DB.forEach(o => o.forEach((w, b) => { DF[b] = (DF[b] || 0) + 1; }));
  const rank = W => KD.map(r => {
    let s = 0; W.forEach(([t, w]) => { if (!t) return; let h = 0, g = 0; r.kw.forEach(([re, n]) => { if (re.test(t)) h += n >= 4 ? 1.6 : n >= 3 ? 1.3 : 1; }); bi(t).forEach(b => { const x = DB[r.i].get(b); if (x) g += x * Math.max(0, Math.log(KD.length / DF[b]) - 2.2) / 3; }); s += (Math.min(h, 3) + Math.min(g, 1.6)) * w; });
    return { r, s: r.base ? s * .55 : s };
  }).filter(x => x.s >= .9).sort((a, b) => b.s - a.s || a.r.i - b.r.i).filter((x, i, L) => i < 2 || x.s >= L[0].s * .3);
  const take = (L, n, max) => { const o = []; let c = 0; L.forEach(x => { if (o.length < n && (c + x.r.doc.length <= max || !o.length)) { o.push(x.r); c += x.r.doc.length; } }); return o; };

  /* ── 電路接法範本：照這個接，換數值就好（mixa/test/haiku.js 會真的畫一遍） ── */
  const NET = [
    ['分壓', 'V1 in 0 12V\nR1 in out 1k\nR2 out 0 2k'],
    ['RC 充電（開關閉合後電容慢慢充到電源電壓）', 'V1 n1 0 5V\nS1 n1 n2 closed\nR1 n2 out 10k\nC1 out 0 100uF'],
    ['RLC 串聯', 'V1 in 0 10V\nR1 in a 10\nL1 a out 10mH\nC1 out 0 1uF'],
    ['惠斯登電橋（兩條分壓並排，中間跨檢流計）', 'V1 a 0 10V\nR1 a b 10\nR2 b 0 20\nR3 a c 30\nR4 c 0 60\nG1 b c'],
    ['反相放大（訊號經 R1 進負輸入，Rf 從輸出接回負輸入，正輸入接地）', 'V1 in 0 1V\nR1 in n 1k\nRf n out 10k\nU1 0 n out'],
    ['非反相放大（訊號進正輸入，負輸入接 Rf、R1 分壓）', 'V1 in 0 1V\nU1 in n out\nRf out n 9k\nR1 n 0 1k'],
    ['共射放大（分壓偏壓；C1、C2 只讓訊號過，CE 把訊號從射極旁路到地）', 'Vcc vcc 0 12V\nR1 vcc b 47k\nR2 b 0 10k\nRC vcc c 2.2k\nRE e 0 1k\nQ1 c b e\nC1 in b 10uF\nC2 c out 10uF\nCE e 0 100uF'],
    ['橋式整流加濾波', 'V1 a b 17V\nD1 a p\nD2 b p\nD3 0 a\nD4 0 b\nC1 p 0 470uF\nR1 p 0 1k'],
    ['CMOS 反相器', 'V1 vdd 0 5V\nM1 out in vdd pmos\nM2 out in 0 nmos'],
    ['RC 相移振盪器（三節高通 RC：C 串在路上、R 接地，每節各轉 60°；放大器反相 180°。第三個 R 接到負輸入，那裡是虛接地）', 'C1 out a 10nF\nR1 a 0 10k\nC2 a b 10nF\nR2 b 0 10k\nC3 b c 10nF\nR3 c n 10k\nRf n out 300k\nU1 0 n out']
  ];
  /* ── 示範：看它怎麼拆，不要照抄內容 ── */
  const DEMO = [
    ['數學推導：先看到、再算、最後才寫一般式。每一步都說為什麼可以這樣做', { title: '切線的斜率', frames: [
      { say: '先看這條彎的線。它每個地方斜的程度都不一樣，我們想知道 x 等於 1 這一點到底有多斜。', show: { p: { kind: 'plot', x: [0, 3], y: [0, 9], curves: [{ id: 'f', f: 'x^2', label: 'y = x²', color: '藍' }], points: [{ on: 'f', x: 1, label: 'A' }] } } },
      { say: '一個點算不出斜率，因為斜率要有兩個點才能比。所以先借一個旁邊的點 B，把兩點連起來，這條紅線的斜率是 3。', show: { p: { kind: 'plot', x: [0, 3], y: [0, 9], curves: [{ id: 'f', f: 'x^2', label: 'y = x²', color: '藍' }], points: [{ on: 'f', x: 1, label: 'A' }, { on: 'f', x: 2, label: 'B' }], lines: [{ through: ['A', 'B'], label: '割線', color: '紅' }] } } },
      { say: '這個 3 只是 A 到 B 的平均，還不是 A 自己的斜率。讓 B 往 A 靠近，誤差就會越來越小。B 在 1.1 的時候，斜率變成 2.1，已經很接近 2 了。', show: { d: { kind: 'derive', steps: [{ l: '\\text{B 在 } 2', r: '\\frac{4-1}{2-1}=3', op: ':' }, { l: '\\text{B 在 } 1.1', r: '\\frac{1.21-1}{1.1-1}=2.1', op: ':', note: '越靠近越接近 2' }] } } },
      { say: '把靠近的距離叫做 h，斜率算出來剛好是 2 加 h。h 變成零的時候就剩下 2。所以一點的斜率，就是旁邊那個點靠過來時，割線斜率最後停住的值。', show: { d: { kind: 'derive', steps: [{ l: 'm', r: '\\frac{(1+h)^2-1}{h}', note: '兩點的高低差除以距離' }, { r: '\\frac{2h+h^2}{h}', note: '展開，1 消掉' }, { r: '2+h', note: 'h 還不是 0，才可以約掉' }] } } }],
      qt: 'why', ask: '為什麼不能一開始就把 h 直接寫成零？', hint: '看看分母會變成多少。' }],
    ['電路：先畫接線、讓他看到訊號怎麼走，條件要講完整（兩個條件就講兩個），最後才整理', { title: '振盪的兩個條件', frames: [
      { say: '這個電路沒有接任何輸入。可是它會自己一直產生波形，關鍵就在這條從輸出繞回來的路。', show: { c: { kind: 'circuit', src: NET[9][1], cap: 'RC 相移振盪器' } } },
      { say: '訊號繞一圈回來，要剛好跟原本的步調一樣，才會越推越順。放大器先把它翻了 180 度，剩下的 180 度就交給三節 RC，一節轉 60 度。', show: { s: { kind: 'steps', items: [{ label: '放大器', note: '轉 180°' }, { label: '三節 RC', note: '各轉 60°' }, { label: '回到起點', note: '剛好 360°' }], hl: 1 } } },
      { say: '只有步調對還不夠。訊號經過三節 RC 會變小，只剩二十九分之一。放大器如果沒有把它放大至少 29 倍，每繞一圈就小一點，最後就停了。', show: { b: { kind: 'bars', items: [{ label: '進 RC 前', v: 29, color: '藍' }, { label: '出 RC 後', v: 1, color: '紅' }], unit: '倍' } } },
      { say: '所以要振盪，兩個條件缺一個都不行：繞一圈轉回 360 度，而且繞一圈不能變小。', show: { k: { kind: 'check', items: [{ label: '繞一圈剛好 360°', ok: true }, { label: '放大至少 29 倍', ok: true }], result: '會一直振盪' } }, hide: ['s', 'b'] }],
      qt: 'if', ask: '如果放大器只放大 20 倍，波形會怎麼變？', hint: '想想每繞一圈回來，是變大還是變小。' }],
    ['國文：先給情境，再逐詞，最後講作者為什麼這樣寫（典故、處境、和前後文的關係），不要只翻譯', { title: '為什麼提到曹植', frames: [
      { say: '李白喝酒喝到一半，突然提到三百年前的一個人，陳王，就是曹植。', show: { g: { kind: 'gloss', words: [{ t: '陳王', n: '曹植' }, { t: '昔時', n: '從前' }, { t: '宴', n: '設宴' }, { t: '平樂', n: '平樂觀，宴會的地方' }], hl: [0], tr: '從前曹植在平樂觀設宴' } } },
      { say: '會喝酒的古人那麼多，為什麼偏偏選他？曹植很有才華，可是哥哥當了皇帝以後一直防著他，他的本事沒有地方用。', show: { s: { kind: 'scene', layout: 'row', items: [{ id: 'a', icon: '男人', label: '曹植', note: '有才華' }, { id: 'b', icon: '皇冠', label: '哥哥曹丕', note: '當了皇帝' }], arrows: [{ from: 'b', to: 'a', label: '防著他', color: '紅' }] } } },
      { say: '把兩個人放在一起看就懂了。李白也覺得自己有才華，卻不被重用。所以他表面上在說喝酒，其實是在說自己。', show: { c: { kind: 'compare', cols: [{ title: '曹植', color: '藍', items: ['才高八斗', '被哥哥猜忌', '設宴痛飲'] }, { title: '李白', color: '橘', items: ['自認有才', '離開長安，不受重用', '勸朋友痛飲'] }], rows: ['才華', '處境', '怎麼做'], hl: ['0:1', '1:1'] } }, hide: ['s'] }],
      qt: 'why', ask: '李白如果只是想說喝酒很開心，為什麼不必提到曹植？', hint: '想想曹植的處境。' }]
  ];
  const j = o => JSON.stringify(o);
  const GUIDE = '\n\n【教學手冊】這是給你的完整參考，不是死規定：看學生現在的狀況，你判斷怎麼教最清楚；學生說了別的就照學生的。\n' +
    '〔動筆前先想好五件事，很快想過就寫〕\n' +
    '1. 他剛才說的話是什麼意思：答對、答錯、問問題、還是要換內容？先回應這個，再往下。\n' +
    '2. 這段只讓他多懂哪一件事？用一句話說得出來才開始寫。\n' +
    '3. 這件事成立要哪些條件？全部列出來，一個都不能漏（例如「要平衡」是合力為零而且合力矩為零，兩個都要講）。這段講不完的條件就明說「還有一個條件，等一下講」。\n' +
    '4. 哪一張圖能讓他「看到」原因，而不是只看到結論？\n' +
    '5. 數字先算過一遍，話、圖、題目裡的數字要一樣。\n' +
    '〔怎樣才算講到位〕\n' +
    '- 講「為什麼」：每說一個結論，下一句就接原因。說「變大」「變快」「相反」時，要說是什麼造成的。\n' +
    '- 用同一個小例子從頭走到尾，數字小、好心算；講完例子才說一般的規則。\n' +
    '- 每一步都說為什麼可以這樣做，不要只說「移項」「代入」「化簡」。\n' +
    '- 適用範圍和例外要講：什麼時候不能用、最常被誤會的是什麼。\n' +
    '- 再深一層：公式背後的意思、作者的用意、這個設計少了會怎樣。文科不能只翻譯或只列重點，要講到動機、處境、前因後果。\n' +
    '- 不要空話：「這很重要」「大家要注意」「有很多應用」這種句子刪掉，換成具體的內容。說法不要含糊，例如「推前或推後一點」要改成「往前推 60 度」。\n' +
    '- 不確定的事實、年代、數字就不要說，或說你不確定；不要編。\n' +
    '〔say 只寫老師說出口的話〕say 會一字不漏念給學生聽。不要寫出你的打算、給自己的指示、欄位名稱或任何工具的事：「先呼叫 show」「畫面上要寫出…」「這一格要畫…」「最後問學生…」都不可以。直接講內容。\n' +
    '〔ask 只問一件事〕一次只寫一個問句（後面可以接很短的「為什麼？」）。最後一格的 say 不要先把同一題問過。題目只能用這段或前面教過的東西回答，不要問「懂了嗎」。他答錯時，先說他哪裡想對了，再換一個例子或換一張圖，不要把同一段話再說一次。\n' +
    '〔挑圖：先問自己要讓他看到什麼〕\n' +
    '- 東西長什麼樣、怎麼接、怎麼動 → 這科專用的圖（電路 circuit、受力 forces、斜面 incline、邏輯 logic、光路 optics、分子 chem…），沒有才用 scene 或 geo。\n' +
    '- 一個量怎麼跟著另一個量變 → plot，把要看的點、切線、面積標出來。同一張圖改一個數再 show 一次，他才看得到變化。\n' +
    '- 為什麼這個式子成立 → 先一張看得到的圖，derive 放旁邊一行一行長出來，圖留著。推導不可以從頭到尾只有式子。\n' +
    '- 誰大誰小 bars；整體怎麼分 pie；兩樣東西差在哪 compare；一步一步 steps；繞一圈 cycle；先後 timeline；分類 tree。\n' +
    '- 文句 gloss、sentence、poem；人物關係和情境 scene；整理規律才用 table；新名詞在他看過東西之後才用 card。\n' +
    '- text、card、table 是配角。連續兩格都只有字，就想想有沒有圖可以演。\n' +
    '〔圖怎麼寫才不會錯〕\n' +
    '- 每塊面板第一次出現一定要有 "kind"，欄位名照下面的說明書一字不差，沒列的欄位不要自己發明。\n' +
    '- 說明書裡寫「由引擎算」的，只給題目的數字，不要自己算好答案塞進去。\n' +
    '- 話裡說到的東西（A 點、紅線、右邊的電阻、60 度）圖上一定要有，而且名字、顏色、數字一樣。圖上沒有的不要說「你看這條紅線」。\n' +
    '- 一格只多一個新東西，同一個東西用同一個 id 接著改，不要每格換一張全新的圖。\n' +
    '- LaTeX 在 JSON 裡反斜線要寫兩個：\\\\frac。\n' +
    '〔電路一定照這樣接〕circuit 的 src 是網表：每行「名稱 節點 節點 數值」，兩個元件寫同一個節點名就是接在一起。寫完自己走一圈檢查：電流從電源出去有沒有路回來、每個節點是不是至少兩個元件碰到（in、out 可以只有一個）、並聯的兩端節點名是不是一樣、有沒有接地 0。常用接法，改數值就能用：\n' +
    NET.map(x => '- ' + x[0] + '：' + j({ kind: 'circuit', src: x[1] })).join('\n') + '\n' +
    '沒有把握的電路，用說明書裡專用的圖（voltage_divider、wheatstone、thevenin、rectifier、opgain、bjtbias…）比自己接安全。\n' +
    '〔示範〕看它怎麼拆步驟、怎麼把話和圖對在一起、怎麼問，內容不要照抄。實際的格數和其他欄位照前面的規定。\n' +
    DEMO.map(x => '● ' + x[0] + '\n' + j(x[1])).join('\n') +
    '\n\n【每一種圖的說明書】格式：名稱{欄位}｜什麼時候用｜詳細用法和範例。? 是可以省略；範例裡省略了 kind，寫的時候一定要加。和前面講過同一種圖時，兩邊的寫法都可以用。' + MAN;

  /* ── 圖先試畫，畫不出來的不交給老師 ── */
  const NOTRY = /^(kin|map|chem|music|graph|svg)$/, T = () => performance.now();
  function netBad(src) {   /* 網表：只碰到一個元件的節點＝線斷在那裡 */
    const N = {}, L = String(src || '').split(/\n|;/).map(x => x.trim()).filter(Boolean); if (L.length < 2) return '元件太少';
    L.forEach(l => { const t = l.split(/\s+/), c = t[0][0].toUpperCase(), n = /[UQM]/.test(c) && t.length > 3 ? 3 : 2; t.slice(1, 1 + n).forEach(x => { N[x] = (N[x] || 0) + 1; }); });
    const b = Object.keys(N).filter(k => N[k] < 2 && !/^(in|out|vin|vout|vi|vo|a|b|vdd|vcc|0|gnd)\d*$/i.test(k)); return b.length ? '節點 ' + b.join('、') + ' 只接到一個元件' : '';
  }
  async function tryFig(p) {
    if (!p || !p.kind) return '沒有 kind'; const W = X.win(), B = W && W.SB; if (p.kind === 'circuit') { const e = netBad(p.src); if (e) return e; } if (!B || !B._render) return ''; if (B.R && !B.R[p.kind] && !KDN[p.kind]) return '沒有「' + p.kind + '」這種圖'; if (NOTRY.test(p.kind)) return '';
    const n0 = B.issues ? B.issues.length : 0;
    const r = await Promise.race([(async () => { try { const e = await B._render(JSON.parse(j(p))), n = e && (e.node || e); if (!n || !n.nodeType) return '畫不出東西'; const t = String(n.textContent || ''); return /資料不夠|沒有資料/.test(t) ? '資料不夠' : n.outerHTML.length < 200 ? '畫不出東西' : ''; } catch (e) { return '欄位寫錯：' + String(e && e.message || e).slice(0, 60); } })(), new Promise(z => setTimeout(() => z(''), 1500))]);
    if (B.issues) B.issues.length = n0; return r;
  }

  /* ── 背後備課 ── */
  const NOTE = new Map(); let busy = 0;
  const key = (secs, k) => X.subj() + '|' + secs.join('/') + '|' + k;
  const PREP = '這次不是上課，是課前備課：不要寫 frames，只輸出一個 JSON 物件：\n{"must":["必講的重點，條件要寫完整"],"ex":"一個從頭走到尾的小例子，數字都算好","figs":[{"for":"給他看什麼","panel":{"kind":"…"}}],"trap":["最常見的誤會，和為什麼不對"],"why":{"q":"不懂道理就答不出來的一題","a":"答案，兩三句"},"deep":"再深一層：為什麼會這樣、作者的用意、或少了它會怎樣"}\n規則：\n- 這次可以慢慢想，要對。must 2～5 條，每條一句話；一個結論要好幾個條件才成立時，全部寫出來。\n- ex 的每個數字都先在心裡驗算兩次；寫成「題目 → 每一步 → 答案」，150 字內。沒有數字的科目，寫一個具體情境或一句原文。\n- figs 2～3 張，依上課順序：第一張是東西本身（電路、裝置、圖形、情境），不是文字卡或表格。panel 是可以直接放進 show 的完整內容，照說明書的欄位寫；電路要走過一圈確認沒有接錯。數字和 ex 一樣。\n- 只備這一節，不要教到後面的節。學生是第一次學的人。';
  const clip = (t, n) => String(t == null ? '' : typeof t === 'string' ? t : j(t)).replace(/\s+/g, ' ').trim().slice(0, n);
  /* ── 混合版（mix.html）：正式的備課交給 Sonnet。一節只備一次、每小時最多 12 次（含排步驟），超過就退回 Haiku 備，費用不會失控 ── */
  const S5 = 'claude-sonnet-5-6', BIG = [], own = new Map(), sid = (secs, k) => 'S|' + secs.join('/') + '|' + k;
  const room = () => { const t = Date.now(); while (BIG.length && t - BIG[0] > 3600000) BIG.shift(); return BIG.length < 12; };
  const big = () => { if (!room()) return 'claude-haiku-5-5'; BIG.push(Date.now()); return S5; };
  /* 換了科目、舊大綱還沒被換掉時，不要再替舊大綱花錢備課 */
  const stale = secs => { const s = X.subj(), id = secs.join('/'); if (!s) return false; if (!own.has(id)) { own.set(id, s); return false; } return !X.near(own.get(id), s); };
  const psys = (t, n) => [{ type: 'text', text: '你是最會教初學者的老師，正在替一堂語音加白板的一對一課備課。另一位老師會照你的筆記即時講，他講得快但沒有時間想，所以條件、數字、題目都要由你先想對。用繁體中文（台灣用語）。只輸出要求的 JSON，不要其他字，每個欄位都寫短。\n\n【畫圖】面板寫成 {"kind":"種類",…欄位}。這一節可能用得到的種類（用法照寫，不要自創欄位；都不合適就用 card 或 steps）：\n' + take(rank([[t, 2]]), n, 3200).map(r => '• ' + r.sig + '｜' + r.use + (r.doc ? '｜' + r.doc : '')).join('\n') + (/電路|電子|RLC|放大|濾波|二極體|電晶體/.test(t) ? '\n\n【電路接法範本】（數字可以換；換了就整份筆記用同一組）\n' + NET.map(x => JSON.stringify(x)).join('\n').slice(0, 2600) : '') }];
  const PREP2 = '這次是課前備課，只輸出一個 JSON 物件：\n{"must":["必講的重點，條件寫完整"],"ex":"一個從頭走到尾的小例子，數字都算好","figs":[{"for":"給他看什麼","panel":{"kind":"…"}}],"qs":[{"q":"要問他的題目","a":"答案和道理"}],"trap":["最常見的誤會，和為什麼不對"],"deep":"再深一層：為什麼會這樣、少了它會怎樣"}\n規則：\n- must 2～4 條，每條一句。一個結論要好幾個條件才成立時，全部寫出來。\n- ex 120 字內，寫成「題目 → 每一步 → 答案」，每個數字驗算過。沒有數字的科目寫一個具體情境或一句原文。\n- figs 2 張：第一張是東西本身（電路、裝置、圖形、情境），不是文字卡或表格。圖上的數值和 ex、qs 完全同一組。\n- qs 3 題，彼此不同類：一題問為什麼、一題改掉一個東西會怎樣、一題自己做。不懂道理就答不出來；題目要用到的數字，圖上一定看得到。\n- trap 1～2 條，deep 一兩句。\n- 只備這一節，不要教到後面的節。學生是第一次學的人。';
  /* 學生問到要算的、筆記裡又沒有：Haiku 這段先講道理，Sonnet 在背後算，下一段附上。每小時最多 20 次 */
  const CAL = [], calT = [];
  async function calc(q, said) {
    const t = Date.now(), O = X.OL(), n = O.secs && noteOf(O.secs, O.cur), ns = String(q).match(/\d+(\.\d+)?/g) || []; if (n && n.txt && ns.length && ns.every(x => n.txt.includes(x))) return; if (CAL.some(c => c.q === q)) return;
    while (calT.length && t - calT[0] > 3600000) calT.shift(); if (calT.length >= 20) return; calT.push(t); const it = { q, sj: X.subj(), txt: '' }; CAL.push(it); while (CAL.length > 6) CAL.shift();
    try {
      const r = await X.call({ m: S5, system: [{ type: 'text', text: '你在背後替一位正在上課的老師把數字算對。只輸出純文字，150 字內：用到的數值 → 每一步 → 答案和單位。題目沒給的數值，用老師剛才講的或備課筆記裡的；都沒有就只寫式子，不要自己編。老師剛才講錯了就直接寫出正確的。' }], messages: [{ role: 'user', content: '科目：' + X.subj() + '\n備課筆記：\n' + ((n && n.txt) || '（沒有）').slice(0, 1500) + '\n\n最近講過：\n' + (X.cov().slice(-600) + '\n' + said).slice(-1000) + '\n\n學生問：「' + q + '」' }], effort: 'low', max_tokens: 3000, timeout: 40000, task: 'mxcalc' });
      it.txt = clip(r && r.text, 300); if (it.txt) X.log('備課', '背後算好：' + q.slice(0, 20));
    } catch (e) { X.log('備課', '背後沒算成：' + String(e && e.message || e).slice(0, 40)); }
  }
  const calTxt = () => { const L = CAL.filter(c => c.txt && c.sj === X.subj()).slice(-2); return L.length ? '\n\n【剛在背後算好的】（之前講的數字和這裡不一樣，就用一句話更正；用不到就不提）\n' + L.map(c => '- 他問「' + c.q.slice(0, 50) + '」：' + c.txt).join('\n') : ''; };
  async function prepS(secs, k, name, steps) {
    const id = sid(secs, k), had = NOTE.get(id); if (!secs[k] || (had && (had.txt != null || had.run || had.n > 1)) || stale(secs)) return; if (!room()) return prep(secs, k, name, steps); const m = big();
    return prep(secs, k, name, steps, { id, m, system: psys(secs[k] + ' ' + (steps || []).join(' ') + ' ' + name + ' ' + X.subj(), 8) });
  }
  async function prep(secs, k, name, steps, S) {
    const id = S ? S.id : key(secs, k), had = NOTE.get(id); if (!secs[k] || (had && (had.txt != null || had.run || had.n > 1)) || busy > 2) return; const it = had || { n: 0 }; it.n++; it.run = 1; NOTE.set(id, it); busy++; const t0 = T();
    try {
      const r = await X.call({ ...(S ? { m: S.m } : {}), system: S ? S.system : X.sys(), messages: [{ role: 'user', content: '這堂課的大綱（路線「' + name + '」）：\n' + secs.map((x, i) => (i + 1) + '. ' + x).join('\n') + '\n\n現在替第 ' + (k + 1) + ' 節「' + secs[k] + '」備課。' + (steps && steps.length ? '這一節打算分這幾步：' + steps.join(' → ') + '。' : '') + '\n\n已經教過的：\n' + (X.cov().slice(-1200) || '（還沒開始）') + '\n\n' + (S ? PREP2 : PREP) }], effort: S ? 'medium' : 'high', max_tokens: S ? 8000 : 12000, timeout: 90000, task: S ? 'mxprep' : 'hkprep' });
      const o = X.parse(String(r && r.text || '')); if (!o || !(Array.isArray(o.must) && o.must.length)) throw new Error('格式不對');
      const F = []; for (const f of (Array.isArray(o.figs) ? o.figs : []).slice(0, 3)) { const p = f && f.panel; if (!p) continue; fix('', p); const e = await tryFig(p); if (e) { X.log('備課', '丟掉一張圖（' + (p.kind || '') + '：' + e + '）'); continue; } const s = j(p); if (s.length < 1500) F.push('- ' + clip(f.for, 40) + '：' + s); }
      const L = ['必講：' + o.must.slice(0, 5).map(x => clip(x, 120)).join('；')]; if (o.ex) L.push('算好的例子：' + clip(o.ex, 300)); if (F.length) L.push('試畫過、可以直接用的圖（可以先放一部分，再一格一格加）：\n' + F.join('\n'));
      if (Array.isArray(o.trap) && o.trap.length) L.push('常見誤會：' + o.trap.slice(0, 3).map(x => clip(x, 100)).join('；')); if (Array.isArray(o.qs) && o.qs.length) L.push('問他的題（從這裡挑還沒問過的，可以改成順口的說法，數字不要換）：\n' + o.qs.slice(0, 3).filter(x => x && x.q).map(x => '- ' + clip(x.q, 90) + '（答：' + clip(x.a, 140) + '）').join('\n')); if (o.why && o.why.q) L.push('問道理的題：' + clip(o.why.q, 80) + '（答：' + clip(o.why.a, 160) + '）'); if (o.deep) L.push('再深一層：' + clip(o.deep, 220));
      it.txt = L.join('\n'); X.log('備課', '第 ' + (k + 1) + ' 節「' + secs[k] + '」備好（' + ((T() - t0) / 1000).toFixed(1) + ' 秒，圖 ' + F.length + ' 張）');
    } catch (e) { X.log('備課', '第 ' + (k + 1) + ' 節沒備好：' + String(e && e.message || e).slice(0, 40)); }
    it.run = 0; busy--; while (NOTE.size > 40) NOTE.delete(NOTE.keys().next().value); setTimeout(tick, 50);
  }
  /* 給了路線還沒選：每條路線的第一節先備；選好了：這一節和下一節 */
  function tick() {
    try {
      if (!X.on()) return; const O = X.OL(); if (O.plans) { O.plans.slice(0, 3).forEach(p => prep(p.secs, 0, p.name)); return; }
      /* 混合版：這一節馬上請 Sonnet 備；下一節等這一節教了兩段再備，常常換路線、換主題時才不會白花 */
      if (X.mix && O.secs) { [O.cur].concat(X.nn() >= 2 ? [O.cur + 1] : []).forEach(k => { if (k < O.secs.length) prepS(O.secs, k, O.name, X.steps(k)); }); return; }
      if (O.secs) [O.cur, O.cur + 1].forEach(k => { if (k < O.secs.length) prep(O.secs, k, O.name, X.steps(k)); });
    } catch (e) { X.log('備課', '出錯：' + String(e && e.message || e).slice(0, 40)); }
  }

  /* ── 每段附上：最合適的幾種圖、這一節的備課筆記。提早想和正式送的要一字不差，同一句話十秒內用同一份 ── */
  /* 他正在選路線：看得出選哪一條，就先給那條第一節的筆記，第一段正課才不會沒有準備 */
  const picked = (P, stu) => { const u = String(stu || ''), m = u.match(/[一二兩三四1-4]/), i = P.findIndex(p => u.includes(p.name) || (p.name.length > 3 && u.length > 2 && p.name.includes(u.replace(/[，。！？,.!?\s]|我要|我想|選|走|就|那條|這條/g, '') || '\n'))), k = i >= 0 ? i : m ? '一二三四'.indexOf(m[0]) >= 0 ? '一二三四'.indexOf(m[0]) : m[0] === '兩' ? 1 : +m[0] - 1 : /好|都可以|隨便|開始/.test(u) ? 0 : -1; return P[k] ? NOTE.get(key(P[k].secs, 0)) : null; };
  const noteOf = (secs, k) => { const s = X.mix && NOTE.get(sid(secs, k)); return s && s.txt ? s : NOTE.get(key(secs, k)); };
  let last = { k: '', t: 0, v: '' };
  function extra(req, stu, go, mat) {
    const O = X.OL(), k = go != null ? go : O.cur, id = req + '|' + (O.secs ? key(O.secs, k) : ''); if (last.k === id && T() - last.t < 10000) return last.v;
    const W = [[X.subj(), .4], [stu || String(req || '').slice(0, 200), stu && stu.length > 5 ? 1.6 : .6]], in1 = !mat && O.secs && k < O.secs.length; if (in1) W.push([O.secs[k], 2], [X.steps(k).join('；'), 1.4], [O.name, .5]); if (mat) W.push([mat, 1.4]);
    const L = take(rank(W), 6, 2200), n = in1 ? noteOf(O.secs, k) : O.plans ? picked(O.plans, stu) : null;
    const v = (L.length ? '\n\n【這段可能合適的圖】（參考，你有更好的就用你的；說明書裡都有）\n' + L.map(r => '• ' + r.sig + '｜' + r.use + (r.doc ? '｜' + r.doc : '')).join('\n') : '') + (n && n.txt ? '\n\n【這一節的備課筆記】（你課前寫好、算過的，只給你看，不要照念也不要提到它；挑這一段用得到的，不必一次講完，還沒教到的先不要說出來。學生問別的就先回答他）\n' + n.txt : '') + (X.mix ? calTxt() : '');
    last = { k: id, t: T(), v }; return v;
  }

  /* ── 防呆 ── */
  /* 以逗號、句號為單位念；整句是給自己的指示就不念。沒寫完的最後一小段先等著，前面念過的不會變 */
  const LEAK = /sec_done|分鏡|備課筆記|面板 ?id|畫面上要(寫|畫|放|顯示|出現)|這一?格要(畫|寫|放|講)|(呼叫|使用|用|先) ?(show|hide|focus|kind)(?![a-z])|JSON 最外層|"(kind|show|say|ask|frames)"|(最後|接著|然後|再)問學生|(照|依)(前面的|系統)?(規定|提示詞)/i;
  const leaked = new Set(), say = (t, done) => { const P = String(t).match(/[^，。！？；\n]*[，。！？；\n]+|[^，。！？；\n]+$/g) || []; let o = ''; P.forEach((x, i) => { if (i === P.length - 1 && !done && !/[，。！？；\n]$/.test(x)) return; if (LEAK.test(x)) { if (!leaked.has(x) && leaked.size < 40) { leaked.add(x); X.log('防呆', '不念：' + x.slice(0, 30)); } return; } o += x; }); return o; };
  const ask1 = q => { const P = String(q).match(/[^？?]*[？?]+/g) || []; if (P.length < 2) return q; const r = P.slice(1).join('').replace(/\s/g, ''); if (r.length <= 7) return q; X.log('防呆', '一次問了 ' + P.length + ' 題，只留第一題'); return P[0].trim(); };
  /* 忘了寫 kind、欄位大小寫不同：看得出是哪一種就補 */
  const nm = s => String(s).toLowerCase().replace(/[_\-\s°]/g, '');
  function fix(id, p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return; if (!p.kind) { const w = typeof p.type === 'string' && KDN[p.type] ? p.type : KDN[id] ? id : ''; if (w) { p.kind = w; if (p.type === w) delete p.type; } else if (typeof p.src === 'string') { p.kind = /^\s*[RCLVIDBSUQM]\w* \S+ \S+/m.test(p.src) ? 'circuit' : /^\s*(flowchart|graph |sequenceDiagram|mindmap|stateDiagram)/.test(p.src) ? 'graph' : /\\/.test(p.src) ? 'tex' : ''; if (!p.kind) delete p.kind; } else { const ks = Object.keys(p).filter(k => !/^(cap|id|pin|hl|note|title|color|label|unit)$/.test(k)), c = ks.length ? KD.filter(r => r.f.length && ks.every(k => r.f.includes(k))).sort((a, b) => a.f.length - b.f.length || a.i - b.i)[0] : null; if (c) p.kind = c.names[0]; } if (p.kind) X.log('防呆', '沒寫 kind，補成 ' + p.kind); }
    const r = KDN[p.kind]; if (!r) return; Object.keys(p).forEach(k => { if (r.f.includes(k)) return; const m = r.f.find(x => nm(x) === nm(k)); if (m && p[m] === undefined && k.length > 2) { p[m] = p[k]; delete p[k]; } });
  }
  return { psys, big, calc, guide: GUIDE, tick, extra, say, ask: ask1, fix, NET, DEMO, NOTE, tryFig, netBad, pick: (t, s) => take(rank([[s || '', .4], [t, 2]]), 6, 2200).map(r => r.names[0]) };
};
