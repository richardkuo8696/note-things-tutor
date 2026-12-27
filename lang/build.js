#!/usr/bin/env node
/* 產生語言頁：node lang/build.js（要先跑完 mixa、v5、app 三支 build.py）。說明在 lang/README.md。
   lang/xx.json（字典）＋ lang/xx.js（老師、聽寫、念稿的規則）→ xx.html、xx-learn.html、xx-notes.html、xx-phone.html、mixa/xx.engine.html、lang/v/*
   正式版的檔案只讀不寫。核心程式要改的地方都列在 PATCH，找不到或找到不只一處就停下來報錯，不會默默漏掉。 */
const fs = require('fs'), path = require('path'), cr = require('crypto');
const need = m => { for (const p of [m, '/opt/node-tools/node_modules/' + m, '/opt/node22/lib/node_modules/' + m]) try { return require(p); } catch (e) {} throw new Error('缺 ' + m + '：npm i -g ' + m); };
const ac = need('acorn');
const R = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8'), CJ = /[\u3400-\u9fff]/;
const die = m => { console.error('[lang] ' + m); process.exit(1); };
const OUT = path.join(__dirname, 'v'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
const put = (name, s) => { const h = cr.createHash('sha256').update(s).digest('hex').slice(0, 10), f = name + '.' + h + '.js'; fs.writeFileSync(path.join(OUT, f), s); return 'lang/v/' + f; };

/* 句尾：英文句點要算，小數點和縮寫不算 */
const END = String.raw`(?:[。！？!?；;\n]|[^\d.]\.|\d\.(?=\s))\s*$`, NODOT = String.raw`(?:[^。！!；;.]|\.(?=\d))`;
/* [檔案包含的程式, 原文, 換成, 幾處] */
const PATCH = [
  /* 念稿 */
  ['const speakable = (t, cx) => {', 'const speakable = (t, cx) => { if (window.__lx.say) return window.__lx.say(t, cx);'],
  [String.raw`const HOLD_RE = /[0-9A-Za-z.,^_{}\\$()+\-−=<>*\/×÷·²³⁰-⁹ⁿ⁻₀-₉α-ωΑ-Ω°%℃√ ]+$/;`, String.raw`const HOLD_RE = /(?:[\d=+\-−*\/^<>≤≥×·(\\$]\S*[ \t]+)*\S*$/;`],
  ["LS.get('qw_rate', '0')", "LS.get('qw_rate_en', '0.0125')"], ["LS.set('qw_rate', String(rate))", "LS.set('qw_rate_en', String(rate))"], ['0.0045', '0.0125', '*'],
  [String.raw`flush || /[。！？!?；;\n]\s*$/.test(pend)`, 'flush || /' + END + '/.test(pend)'], ['|| pend.length > 120) ship();', '|| (pend.length > 240 && /\\s$/.test(pend))) ship();'],
  [String.raw`!/[，。！？；,!?;\n]/.test(sent[k - 1])`, String.raw`!/[，。！？；,.!?;\n]/.test(sent[k - 1])`],
  [String.raw`sent = /[。！？!?；;\n]\s*$/.test(sp)`, 'sent = /' + END + '/.test(sp)'],
  ['if (!flush && sent && T.since >= 40) flush = true;', 'if (!flush && sent && T.since >= 90) flush = true;'],
  ['if (!flush && clause && T.since >= 6 &&', 'if (!flush && (clause || sent) && T.since >= 16 &&'],
  [String.raw`txt.match(/^[\s\S]*?[。！？!?]/); const cut`, String.raw`txt.match(/^[\s\S]*?(?:[。！？!?]|[^\d.]\.(?=\s))/); const cut`],
  /* 聲音：這個語言用千問內建的道地聲音，不用複製聲音（en.js 的 voices，設定裡可以挑） */
  ["ttsModel: () => LS.get('qw_tts_model', 'qwen-audio-3.1-tts-flash'), voice: () => LS.get('qw_voice', QW_VOICE0).trim()", "ttsModel: () => 'qwen-audio-3.1-tts-flash', voice: () => window.__lx.voice()"],
  ["qw_voice: q('#qwVoice').value.trim()", "qw_voice_en: q('#qwVoice').value.trim()"],
  /* 老師最後問了什麼 */
  [String.raw`sp.match(/[^。！!；;]*[？?]\s*$/)`, 'sp.match(/' + NODOT + String.raw`*[？?]\s*$/)`],
  [String.raw`t.match(/[^。！!？?；;\n]*[？?]\s*$/)`, String.raw`t.match(/(?:[^。！!？?；;\n.]|\.(?=\d))*[？?]\s*$/)`],
  [String.raw`sp.match(/([^。！!；;]*[？?])\s*$/)`, 'sp.match(/(' + NODOT + String.raw`*[？?])\s*$/)`],
  [String.raw`.match(/[^。！!；;]+[。！!；;]/g)`, '.match(/' + NODOT + '+[。！!；;.]/g)'],
  /* 聽寫 */
  ['if (t.length < 2 || t.length > 12 || v[t]) continue;', 'if (t.length < 2 || t.length > 40 || v[t]) continue;'],
  ['if (fin) cb.commit(t); else cb.partial(t); }', 'if (fin) cb.commit(window.__lx.cmd(t, 1)); else cb.partial(window.__lx.cmd(t, 0)); }'],
  ['  onText(t) { const sys =', '  onText(t) { t = window.__lx.cmd(t, 1); const sys ='],
  ['  recentEcho(t) { const n = norm(t); if (!n) return true;', "  recentEcho(t) { const n = norm(t); if (!n) return true; if (!/[\\u3400-\\u9fff]/.test(t)) return window.__lx.echo(t, (this.turn ? this.turn.spoken : '') + ' ' + this.lastSpoken, !!(this.cont && this.cont.pending));"],
  ['  tailEcho(t) { const n = norm(t); if (!n) return true;', "  tailEcho(t) { const n = norm(t); if (!n) return true; if (!/[\\u3400-\\u9fff]/.test(t)) return window.__lx.tail(t, (this.turn ? this.turn.spoken : '') + ' ' + this.lastSpoken);"],
  ['  isEcho(t) { const n = norm(t); if (!n) return true;', "  isEcho(t) { const n = norm(t); if (!n) return true; if (!/[\\u3400-\\u9fff]/.test(t)) return window.__lx.tail(t, (this.turn ? this.turn.spoken : '') + ' ' + this.lastSpoken);"],
  ["if (!T || T.cut || !n || n.length > 8 || LS.get('mixa_holdans'", "if (!T || T.cut || !n || n.length > 24 || LS.get('mixa_holdans'"],
  /* 分鏡老師 */
  ['split(/[。！？!?]/)[0].slice(0,28)', String.raw`split(/[。！？!?]|\.\s/)[0].slice(0,70)`],
  [String.raw`t+(/[。！？!?]$/.test(t)?'':'。')`, String.raw`t+(/[。！？!?.]$/.test(t)?'':'. ')`],
  [String.raw`all=a.said.join('').split(/(?<=[。！？!?])/)`, String.raw`all=a.said.join('').split(/(?<=[。！？!?]|\.(?=\s))/)`],
  [String.raw`if(!/[。！？!?]$/.test(l))a.h.say(n-1,'。');`, String.raw`if(!/[。！？!?.]\s*$/.test(l))a.h.say(n-1,'. ');`],
  [String.raw`match(/[^。！？!?]*[？?]\s*$/)||[''])[0];if(VAR()`, String.raw`match(/(?:[^。！？!?.]|\.(?=\d))*[？?]\s*$/)||[''])[0];if(VAR()`],
  [String.raw`tx.match(/^[\s\S]*?[。！？!?]/)`, String.raw`tx.match(/^[\s\S]*?(?:[。！？!?]|[^\d.]\.(?=\s))/)`],
  ['.filter(x=>x&&x.length<=16).slice(0,6)', '.filter(x=>x&&x.length<=40).slice(0,6)'],
  ['const plHit=(x,p)=>{', 'const plHit=(x,p)=>{if(!/[\\u3400-\\u9fff]{2}/.test(p.name||""))return window.__lx.hit(x,[p.name].concat(p.secs||[]));'],
  ['const OPENT=u=>{', 'const OPENT=u=>{const t0=window.__lx.topic(u);if(t0)return t0;'],
  ['const ansOkN=(stu,L)=>{', 'const ansOkN=(stu,L)=>{if(!/[\\u3400-\\u9fff]/.test(stu))return window.__lx.ans(stu,L);'],
  ['OLSW.test(x)&&x.includes(sj)', 'OLSW.test(x)&&window.__lx.has(x,sj)', 2],
];
/* 圖的引擎：會自己換行的地方，先整句翻好再換行（換成好幾行以後就查不到了），英文從空格斷 */
const ENGP = { sb: [['function wrapLabel(t, fs, maxW) { const out = [];', "function wrapLabel(t, fs, maxW) { const out = []; t = window.__lx.tr(String(t)); if (!/[\\u3400-\\u9fff]/.test(t)) { for (const para of t.split('\\n')) { let cur = ''; for (const w of para.split(' ')) { const c = cur ? cur + ' ' + w : w; if (cur && textW(c, fs) > maxW) { out.push(cur); cur = w; } else cur = c; } out.push(cur); } return out; }"]],
  gen: [["const wrap = (s, px, maxW) => { const out = [];", "const wrap = (s, px, maxW) => { s = s == null ? '' : window.__lx.tr(String(s)); const out = [];"]] };
const used = PATCH.map(() => 0);
const patch = s => { PATCH.forEach(([a, b], i) => { const n = s.split(a).length - 1; if (n) { used[i] += n; s = s.split(a).join(b); } }); return s; };
const checkPatch = page => { PATCH.forEach(([a, , n], i) => { if (n === '*' ? used[i] < 1 : used[i] !== (n || 1)) die(page + '：核心程式改過了，這一處對不上（找到 ' + used[i] + ' 處）：' + a); used[i] = 0; }); };

function lang(code) {
  const J = JSON.parse(rd('lang/' + code + '.json')), ui = Object.assign({}, J.fig, J.ui), figAll = Object.assign({}, J.ui, J.fig);
  const head = extra => 'window.__LX=' + JSON.stringify(Object.assign({ code, name: J.name, locale: J.locale, punct: J.punct, skip: J.skip }, extra)).replace(/</g, '\\u003c') + ';\n';
  const L = rd('lang/lang.js');
  const core = put(code, head({ ui }) + rd('lang/' + code + '.js') + '\n' + L), figs = put(code + '-fig', head({ ui: figAll }) + L);

  /* ---- 圖：長的字直接換在引擎副本裡（引擎會先量寬度、自動換行，畫完才翻就太晚）；短的由 lang.js 在建立文字時換 ---- */
  const tl = s => { if (figAll[s] !== undefined) return figAll[s]; return null; };
  const engineJs = f => { let src = rd('mixa/v/' + f), a; for (const [x, y] of ENGP[f.split('.')[0]] || []) { if (src.split(x).length !== 2) die(f + ' 改過了，這一處對不上：' + x); src = src.replace(x, () => y); } try { a = ac.parse(src, { ecmaVersion: 'latest', allowReturnOutsideFunction: true }); } catch (e) { die(f + ' 讀不懂：' + e.message); }
    const ed = []; const walk = (n, p) => { if (!n || typeof n.type !== 'string') return;
      if (n.type === 'Literal' && typeof n.value === 'string' && (n.value.match(/[\u3400-\u9fff]/g) || []).length >= 6) { const r = tl(n.value); if (r != null && !(p && p.type === 'Property' && p.key === n)) ed.push([n.start, n.end, JSON.stringify(r)]); }
      else if (n.type === 'TemplateLiteral' && !(p && p.type === 'TaggedTemplateExpression') && (n.quasis.map(q => q.value.cooked).join('').match(/[\u3400-\u9fff]/g) || []).length >= 3) { const r = tl(n.quasis.map(q => q.value.cooked).join('{}')); if (r != null) { let i = 0; const ex = n.expressions.map(e => sub(e)); ed.push([n.start, n.end, '`' + r.split(/(\{\d*\})/).map(x => { const m = x.match(/^\{(\d*)\}$/); return m ? '${' + (ex[m[1] === '' ? i++ : +m[1]] || "''") + '}' : x.replace(/[`\\]|\$\{/g, c => '\\' + c); }).join('') + '`']); return; } }
      for (const k in n) { const v = n[k]; if (k === 'type' || !v || typeof v !== 'object') continue; if (Array.isArray(v)) v.forEach(x => walk(x, n)); else walk(v, n); } };
    const apply = (s0, e0, list) => { list.sort((x, y) => x[0] - y[0]); let o = '', at = s0; for (const [s, e, t] of list) { if (s < at) continue; o += src.slice(at, s) + t; at = e; } return o + src.slice(at, e0); };
    function sub(e) { const keep = ed.length; walk(e, null); const mine = ed.splice(keep); return apply(e.start, e.end, mine); }
    walk(a, null); return { s: apply(0, src.length, ed), n: ed.length }; };
  let eng = rd('mixa/engine.html'), n = 0;
  eng = eng.replace(/<script src="v\/([\w.-]+\.js)"/g, (m, f) => { const r = engineJs(f); n += r.n; return r.n || ENGP[f.split('.')[0]] ? '<script src="../' + put(code + '-' + f.replace(/\.[0-9a-f]{10}\.js$/, ''), r.s) + '"' : m; });
  eng = eng.replace('<script src="../sbe/lib/katex/katex.min.js">', m => '<script src="../' + figs + '"></script>\n' + m).replace('<html lang="zh-Hant">', '<html lang="' + code + '">');
  if (!eng.includes(figs)) die('engine.html 的開頭變了'); fs.writeFileSync(path.join(R, 'mixa', code + '.engine.html'), eng);

  /* 樣式裡直接寫的字（::after{content:"新增"}） */
  const css = s => s.replace(/(::(?:after|before)\s*\{[^{}]*?content:\s*")([^"]*[\u3400-\u9fff][^"]*)"/g, (m, a, z) => ui[z] !== undefined ? a + ui[z].replace(/["\\]/g, '') + '"' : (console.log('樣式裡沒翻：', z), m));
  /* ---- 頁面 ---- */
  const page = (f, o, core1) => { let s = css(rd(f)); if (!core1) s = s.replace(/mixa\/v\/(notes\d+)\.[0-9a-f]{10}\.js/g, (m, nm) => { const a = rd(m), b = css(a); return a === b ? m : put(code + '-' + nm, b); }); const h = s.match(/<head[^>]*>/); if (!h) die(f + ' 沒有 <head>');
    if (core1) { s = patch(s); s = s.replace(/mixa\/v\/((?:learn)\d+)\.[0-9a-f]{10}\.js/g, (m, nm) => { const a = rd(m), b = patch(a); return a === b ? m : put(code + '-' + nm, b); }); checkPatch(f); }
    s = s.replace(/(app-(?:learn|notes|phone))\.html/g, (m, a) => a.replace('app', code) + '.html').replace(/<html lang="zh-Hant">/, '<html lang="' + code + '">').replace(h[0], h[0] + '<script charset="utf-8" src="' + core + '"></script>');
    fs.writeFileSync(path.join(R, o), s); console.log(o, s.length); };
  page('app.html', code + '.html'); page('app-learn.html', code + '-learn.html', 1); page('app-notes.html', code + '-notes.html'); page('app-phone.html', code + '-phone.html', 1);
  console.log(code, '字典', Object.keys(J.ui).length, '+', Object.keys(J.fig).length, '；引擎換掉', n, '處');
}
const all = fs.readdirSync(__dirname).filter(f => /^[a-z]{2}(-[A-Za-z]+)?\.json$/.test(f)).map(f => f.replace('.json', ''));
if (!all.length) die('沒有字典'); all.forEach(lang);
