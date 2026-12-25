/* 新架構（mixa_arch=1）：假 AI，不花錢。node mixa/test/arch.js
   看：Sonnet 不用寫圖的名稱也能出圖、Haiku 編數字／圖種寫錯／算式錯會被擋下重挑、兩次都錯改放文字、接著改同一張圖、答對直接用備好的下一段、進度由 Haiku 記 */
const { open, sleep } = require('../../app/test/h');
const SG = [ // [say, see, Haiku 依序回的答案]
  ['我們先看一條路。小球沿著它走。', { fig: '路線', want: '小球沿著曲線一步步往上走', have: 'y = x^2，x 從 0 到 1' }, [{ kind: 'plot', x: [0, 1], curves: [{ id: 'f', f: 'x^2' }], trace: 'f' }]],
  ['再看丟出去的球。', { fig: '拋球', want: '球飛出去越飛越彎，最後落地', have: '初速 20 m/s，角度 30 度' }, [{ kind: 'projectile', v0: 35, angle: 30 }, { kind: 'projectile', v0: 20, angle: 30 }]],
  ['這個圖種寫錯了。', { fig: '力', want: '往右推的力大於摩擦力', have: '推力 12 N、摩擦力 5 N' }, [{ kind: 'force_magic', a: 1 }, { kind: 'forces', body: 'box', forces: [{ dir: 'right', mag: 12, label: '推力' }, { dir: 'left', mag: 5, label: '摩擦' }] }]],
  ['算一算合力。', { fig: '合力', want: '一行一行算出合力', have: '12 - 5 = 7' }, [{ kind: 'derive', steps: [{ l: 'F', r: '12-5' }, { r: '8' }] }, { kind: 'derive', steps: [{ l: 'F', r: '12-5' }, { r: '7' }] }]],
  ['這張兩次都不行。', { fig: '備用', want: '看到三個重點', have: '質量不變；力越大加速越快；方向相同' }, [{ kind: 'nope' }, { kind: 'nope2' }]]];
(async () => { const a = await open({ quiet: 1, ls: { mic_sv: '0', mixa_arch: '1', mixa_next: '1' } }); const C = { son: [], fig: [], book: 0, list: 0, jud: 0 }; let n = 0, verdict = '對｜對，就是七牛頓。';
  a.st.claude = async (b, k) => { const s = JSON.stringify(b.system || ''), u = JSON.stringify(b.messages);
    if (/家教白板的畫圖員/.test(s)) { if (b.max_tokens === 0) return ''; await sleep(1000); C.fig.push(u); const say = u.match(/老師這格說】\\n1\. ([^\\]*)/), i = SG.findIndex(x => say && x[0].startsWith(say[1])); const id = (u.match(/【(f\d+)：(?:新的圖|接著改)/g) || []).map(x => x.match(/f\d+/)[0]); const R = i < 0 ? [{ kind: 'steps', items: ['甲', '乙'], hl: 0 }] : SG[i][2]; const p = R[/上一次畫的不能用/.test(u) ? R.length - 1 : 0]; return JSON.stringify({ show: Object.fromEntries(id.map(x => [x, p])) }); }
    if (/只記錄，不教課/.test(s)) { C.book++; return JSON.stringify({ got: [1], can: [], sec_done: false, ans: ['七', '7'], ok: '對，合力就是七牛頓。', no: '再看一下兩個力的方向。', hint: '把兩個力相減看看。' }); }
    if (/先接一句話/.test(s)) { C.jud++; await sleep(300); return verdict; }
    if (/這次不用上課/.test(u)) { C.list++; await sleep(1500); return JSON.stringify({ list: [{ t: '一', use: '', can: '算合力', k: ['力有方向', '合力'] }, { t: '二', use: '合力', can: '算加速度', k: ['加速度'] }] }); }
    if (k === 'warm') return ''; if (/看著辦教學路線|大腦/.test('')) return null;
    if (!/一對一語音家教，正在用說的上課，旁邊有一塊白板/.test(s)) return null;
    n++; C.son.push({ s, u }); await sleep(1500); const t = { title: '段' + n };
    if (n === 1) return JSON.stringify(Object.assign(t, { frames: [{ say: '先挑一條路。', see: { fig: '路線圖', want: '兩條路線並排', have: '甲：一、二；乙：一、二' } }], ask: '想走哪一條？', key: '都可以', plans: [{ name: '甲', secs: ['一', '二'] }, { name: '乙', secs: ['一', '二'] }] }));
    if (n === 2) return JSON.stringify(Object.assign(t, { pick: 1, frames: SG.map(x => ({ say: x[0], see: x[1] })), ask: '合力是多少？', key: '7 牛頓，12 減 5' }));
    return JSON.stringify(Object.assign(t, { frames: [{ say: '第' + n + '段往下。', see: { fig: '合力', want: '再多一行', have: '12 - 5 = 7' } }, { say: '同一張圖接著講。' }], ask: '第' + n + '題，合力呢？', key: '7 牛頓' })); };
  await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2500); const out = [];
  const turn = async (q, w) => { const c = n, t0 = a.tts.length, T = Date.now(); a.say(q); while (a.tts.length === t0 && Date.now() - T < 12000) await sleep(20); const f = ((Date.now() - T) / 1000).toFixed(2); await sleep(w); out.push(q + '：出聲 ' + f + ' 秒，Sonnet ' + (n - c) + ' 次'); };
  await turn('我想學牛頓第二定律', 7000); await turn('第一條', 26000); await turn('應該是十二減掉五所以答案會是七牛頓吧', 9000); verdict = '錯｜再看一下兩個力的方向。'; await turn('我覺得應該是兩個加起來變成十七牛頓', 9000);
  const g = await a.L().evaluate(() => ({ f: __mixFig(), log: __triLog.lines.filter(x => /挑圖|進度|備好|大綱|Haiku 接話|分鏡\]|出錯/.test(x)) })); console.log(out.join('\n')); console.log(g.log.map(x => x.slice(0, 150)).join('\n')); console.log(JSON.stringify(g.f)); console.log('Haiku 挑圖', C.fig.length, '記帳', C.book, '清單', C.list, '判斷', C.jud);
  const last = C.son[2] || { u: '', s: '' }; const bad = []; const want = (x, m) => { if (!x) bad.push(m); };
  want(!/"got"|sec_done|"list"|compare|面板id|"kind"/.test(C.son.map(x => x.u + x.s).join('')), 'Sonnet 的說明還有舊欄位：' + (C.son.map(x => x.u + x.s).join('').match(/.{20}("got"|sec_done|"list"|compare|面板id|"kind").{10}/) || [''])[0]); want(g.f.fb === 1, '後備次數 ' + g.f.fb); want(g.f.re >= 3, '重挑次數 ' + g.f.re); want(g.log.some(x => /用上了/.test(x)), '答對沒用到備好的'); want(g.log.some(x => /他答錯了/.test(x)), '答錯沒丟掉'); want(C.list === 1, '清單 ' + C.list); want(!a.errs.length, a.errs.join()); await a.sh('/tmp/arch.png');
  console.log(bad.length ? '有問題：\n' + bad.join('\n') : '全部通過'); if (process.argv[2]) require('fs').writeFileSync(process.argv[2], JSON.stringify(C)); await a.close(); process.exit(bad.length ? 1 : 0); })();
