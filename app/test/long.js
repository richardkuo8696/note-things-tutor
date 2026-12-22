// 長課模擬：我自己當老師寫好 22 段分鏡（RC 電路），學生一句一句問，每段講完拍一張。
// node app/test/long.js 輸出資料夾 [裝置 tl|ph|tp…] ：看畫面和旁白有沒有對上、越上越卡、記憶體有沒有一直長。
const { open, sleep } = require('./h'), S = require('./scenes'), fs = require('fs');
const c = (id, p) => ({ [id]: p });
const L = [
  ['我想學 RC 電路為什麼會慢慢充電', '水桶', [
    ['你看，水龍頭開著，水桶的水慢慢變高。', c('s', { kind: 'scene', items: [{ id: 'f', icon: 'faucet', label: '水龍頭' }, { id: 'b', icon: 'bucket', label: '水桶', note: '水位慢慢升' }], arrows: [{ from: 'f', to: 'b', label: '水', color: '藍' }] })],
    ['水管越細，流得越慢，裝滿就要越久。', c('k', { kind: 'compare', cols: [{ title: '粗水管', color: '藍', items: ['流得快', '很快滿'] }, { title: '細水管', color: '橘', items: ['流得慢', '很久才滿'] }] })]], '那如果桶子變大，裝滿會比較快還是比較慢？'],
  ['比較慢', '電容是桶子', [
    ['沒錯。電路裡也有一個桶子，叫電容，裝的是電荷。', c('d', { kind: 'card', term: '電容', en: 'Capacitor', def: '可以存放電荷的元件，像裝水的桶子', points: ['越大，裝越多電荷'] })],
    ['水管就是電阻，它決定電荷流得多快。', c('m', { kind: 'table', head: ['水', '電'], rows: [['水桶', '電容 C'], ['水管', '電阻 R'], ['水位', '電壓 V']], hl: [[2, 1]] })]], '水位對應到電路裡的什麼？'],
  ['電壓', '接成電路', [
    ['對。把電池、電阻、電容接成一圈，再加一個開關。', c('e', { kind: 'circuit', src: 'V1 n1 0 5V\nS1 n1 n2 open\nR1 n2 n3 1kΩ\nC1 n3 0 100µF' })],
    ['開關關起來，電流就開始流，電容開始充電。', c('e', { kind: 'circuit', src: 'V1 n1 0 5V\nS1 n1 n2 closed\nR1 n2 n3 1kΩ\nC1 n3 0 100µF' })]], '剛接上的那一瞬間，電容裡有沒有電？'],
  ['沒有', '一開始', [
    ['對，一開始電容是空的，電壓是零。五伏特全部落在電阻上。', c('b', { kind: 'bars', items: [{ label: '電阻', v: 5, color: '橘' }, { label: '電容', v: 0, color: '藍' }], unit: 'V' })],
    ['過一會兒，電容分到的變多，電阻分到的變少，加起來還是五。', c('b', { kind: 'bars', items: [{ label: '電阻', v: 2, color: '橘' }, { label: '電容', v: 3, color: '藍' }], unit: 'V' })]], '最後電容會到幾伏特？'],
  ['五伏特', '電流', [
    ['對。用歐姆定律看電流，就是電阻上的電壓除以電阻。', c('q', { kind: 'formula', parts: [{ t: 'I', label: '電流', unit: 'A' }, { t: '=' }, { t: '\\frac{V_R}{R}', label: '電阻電壓除以電阻' }] })],
    ['一開始五伏除以一千歐姆，是五毫安。', c('v', { kind: 'derive', steps: [{ l: 'I', r: '\\frac{5}{1000}', note: '代入' }, { r: '0.005\\,\\text{A}' }, { r: '5\\,\\text{mA}' }] })]], '電容越來越滿，電流會變大還是變小？'],
  ['變小', '曲線', [
    ['所以越到後面充得越慢，畫出來就是這條藍線。', c('p', { kind: 'plot', x: [0, 0.6], y: [0, 6], xlabel: '時間 (s)', ylabel: '電容電壓 (V)', curves: [{ id: 'f', f: '5*(1-exp(-x/0.1))', label: '電容電壓', color: '藍' }], lines: [{ y: 5, label: '5 V' }] })],
    ['零點一秒的時候，大約三點一六伏特。', c('p', { kind: 'plot', x: [0, 0.6], y: [0, 6], xlabel: '時間 (s)', ylabel: '電容電壓 (V)', curves: [{ id: 'f', f: '5*(1-exp(-x/0.1))', label: '電容電壓', color: '藍' }], lines: [{ y: 5, label: '5 V' }], points: [{ on: 'f', x: 0.1, label: '0.1 秒', drop: true }] })]], '看圖，零點五秒的時候充滿了嗎？'],
  ['等一下，為什麼是零點一秒', '時間常數', [
    ['好問題。零點一秒是電阻乘上電容，叫做時間常數。', c('d', { kind: 'card', term: '時間常數', en: 'Time constant', def: '$\\tau = RC$，充到約 63% 要花的時間' })],
    ['一千歐姆乘上一百微法拉，剛好是零點一秒。', c('v', { kind: 'derive', steps: [{ l: '\\tau', r: 'RC' }, { r: '1000 \\times 100\\times10^{-6}', note: '換成法拉' }, { r: '0.1\\,\\text{s}' }] })]], '電阻變成兩倍，時間常數變成多少？'],
  ['零點二秒', '比較兩條', [
    ['對，電阻兩倍就慢兩倍。橘線是兩千歐姆。', c('p', { kind: 'plot', x: [0, 1], y: [0, 6], xlabel: '時間 (s)', ylabel: '電壓 (V)', curves: [{ id: 'f', f: '5*(1-exp(-x/0.1))', label: '1 kΩ', color: '藍' }, { id: 'g', f: '5*(1-exp(-x/0.2))', label: '2 kΩ', color: '橘' }] })]], '哪一條比較早充滿？'],
  ['藍色', '幾個時間常數', [
    ['對。數一數，每過一個時間常數，剩下的就再少掉六成多。', c('s', { kind: 'steps', items: [{ label: '1τ', note: '63%' }, { label: '2τ', note: '86%' }, { label: '3τ', note: '95%' }, { label: '5τ', note: '99%' }], hl: 0 })],
    ['到五個時間常數，就當作充滿了。', c('s', { kind: 'steps', items: [{ label: '1τ', note: '63%' }, { label: '2τ', note: '86%' }, { label: '3τ', note: '95%' }, { label: '5τ', note: '99%' }], hl: 3 })]], '時間常數零點一秒，多久算充滿？'],
  ['零點五秒', '放電', [
    ['沒錯。現在把電池拿掉，讓電容自己放電。', c('e', { kind: 'circuit', src: 'C1 n1 0 100µF\nR1 n1 0 1kΩ' })],
    ['電壓一開始掉很快，後來越掉越慢。', c('p', { kind: 'plot', x: [0, 0.6], y: [0, 6], xlabel: '時間 (s)', ylabel: '電容電壓 (V)', curves: [{ id: 'h', f: '5*exp(-x/0.1)', label: '放電', color: '紅' }] })]], '放電的時間常數跟充電一樣嗎？'],
  ['一樣', '式子', [
    ['一樣，都是 RC。寫成式子，充電和放電就差一個一減。', c('t', { kind: 'tex', src: ['V_{\\text{充}} = 5\\,(1-e^{-t/RC})', 'V_{\\text{放}} = 5\\,e^{-t/RC}'] })]], '時間等於零，代進放電的式子是多少？'],
  ['五', '練習', [
    ['對，五伏特。來算一題：兩千歐姆、五十微法拉。', c('v', { kind: 'derive', steps: [{ l: '\\tau', r: '2000 \\times 50\\times10^{-6}' }] }), '題']], '時間常數是幾秒？'],
  ['零點一秒', '答案', [
    ['算對了，兩個數字不一樣，乘起來卻一樣。', c('v', { kind: 'derive', steps: [{ l: '\\tau', r: '2000 \\times 50\\times10^{-6}' }, { r: '0.1\\,\\text{s}' }], hl: 1 })],
    ['所以只看 R 或只看 C 都不夠，要看乘積。', c('k', { kind: 'compare', cols: [{ title: '第一組', color: '藍', items: ['1 kΩ', '100 µF', '0.1 秒'] }, { title: '第二組', color: '橘', items: ['2 kΩ', '50 µF', '0.1 秒'] }], hl: ['0:2', '1:2'] })]], '那三千歐姆、一百微法拉呢？'],
  ['聽不懂', '換個方法', [
    ['沒關係，我們一步一步來。先把微法拉換成法拉。', c('v', { kind: 'derive', steps: [{ l: '100\\,\\mu\\text{F}', r: '100\\times10^{-6}\\,\\text{F}', note: '微是百萬分之一' }] })],
    ['再乘上三千，就是零點三秒。', c('v', { kind: 'derive', steps: [{ l: '100\\,\\mu\\text{F}', r: '100\\times10^{-6}\\,\\text{F}', note: '微是百萬分之一' }, { l: '\\tau', r: '3000\\times10^{-4}', op: '=' }, { r: '0.3\\,\\text{s}' }] })]], '現在跟得上嗎？'],
  ['可以', '生活中', [
    ['很好。相機閃光燈就是先慢慢充電，再一次放光。', c('s', { kind: 'scene', items: [{ id: 'a', icon: 'battery', label: '電池' }, { id: 'c', label: '電容', note: '慢慢存' }, { id: 'l', icon: 'flashlight', label: '閃光燈', state: 'hot' }], arrows: [{ from: 'a', to: 'c', label: '慢' }, { from: 'c', to: 'l', label: '一瞬間', color: '橘' }] })]], '為什麼拍完要等一下才能再閃？'],
  ['因為要重新充電', '濾波', [
    ['完全正確。它還能把忽高忽低的電壓變平。', c('p', { kind: 'plot', x: [0, 6], y: [0, 6], xlabel: '時間', ylabel: '電壓 (V)', curves: [{ id: 'n', f: '4+0.8*sin(9*x)', label: '輸入', color: '灰' }, { id: 'o', f: '4+0.12*sin(9*x-1.4)', label: '輸出', color: '藍' }] })]], '哪一條是經過電容之後的？'],
  ['藍色那條', '數位', [
    ['對。數位電路裡，這個延遲會讓訊號晚到。', c('w', { kind: 'timing', signals: [{ name: 'IN', wave: '0.1...0..' }, { name: 'OUT', wave: '0..1...0.' }], marks: [{ at: 2, label: '輸入變' }, { at: 3, label: '輸出變' }] })]], '輸出比輸入晚了幾格？'],
  ['一格', '能量', [
    ['對。最後看能量，存在電容裡的是二分之一 C V 平方。', c('q', { kind: 'formula', parts: [{ t: 'E', label: '能量', unit: 'J' }, { t: '=' }, { t: '\\tfrac12 C V^2', label: '電容與電壓' }] })],
    ['代進去，大約一點二五毫焦耳。', c('z', { kind: 'stat', items: [{ v: '1.25', unit: 'mJ', label: '存在電容裡的能量' }] })]], '電壓變兩倍，能量變幾倍？'],
  ['四倍', '電路複雜一點', [
    ['對，因為是平方。看一個有兩個電阻的電路。', c('e', { kind: 'circuit', src: 'V1 n1 0 9V\nR1 n1 n2 1kΩ\nR2 n2 0 2kΩ\nC1 n2 0 10µF' })]], '充滿以後，電容的電壓是多少？'],
  ['六伏特', '分壓', [
    ['沒錯，充滿後電容像斷路，就是兩個電阻在分壓。', c('b', { kind: 'bars', items: [{ label: 'R1', v: 3, color: '橘' }, { label: 'R2', v: 6, color: '藍' }], unit: 'V', hl: [1] })]], '這時候流過電容的電流是多少？'],
  ['零', '整理', [
    ['很好。今天的重點連起來就是這樣。', c('g', { kind: 'graph', src: 'flowchart LR\n A[接上電池] --> B[電流大]\n B --> C[電容變滿]\n C --> D[電流變小]\n D --> E[充滿 停住]' })],
    ['快慢只看一件事，R 乘 C。', c('z', { kind: 'stat', items: [{ v: 'τ = RC', label: '越大越慢' }] })]], '要讓它充快一點，你會怎麼改？'],
  ['把電阻變小', '小測驗', [
    ['對。最後檢查一下，這三句哪些成立。', c('x', { kind: 'check', items: [{ label: '一開始電流最大', ok: true }, { label: '充電速度固定', ok: false }, { label: '5τ 算充滿', ok: true }], result: '兩句對' })]], null]
];
module.exports = L;
if (require.main === module) (async () => {
  const [out, dev] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true }); const a = await open({ ...S.DEV[dev || 'tl'], ls: {} }); let i = -1, want = '';
  a.st.claude = async (bd, k) => { if (k === 'brain') { const m = bd.messages[bd.messages.length - 1], c = JSON.stringify(m.content); if (/tool_result/.test(c)) return ' '; return { show: L[Math.max(0, i)][1] + '：學生說「' + L[Math.max(0, i)][0] + '」' }; } if (k !== 'sbdraw') return null; const t = L[Math.max(0, i)]; return JSON.stringify({ title: t[1], pick: 1, frames: t[2].map(f => ({ say: f[0], show: f[1] })), ...(t[3] ? { ask: t[3] } : {}) }); };
  const cdp = await a.ctx.newCDPSession(a.pg); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
  await a.L().evaluate(() => { window.__fr = []; let l = performance.now(); (function f(t) { window.__fr.push(t - l); l = t; requestAnimationFrame(f); })(l); document.querySelector('#vbtn').click(); }); await sleep(2500);
  for (i = 0; i < L.length; i++) {
    const t0 = Date.now(), n = a.calls.filter(c => c.k === 'sbdraw').length; await a.L().evaluate(() => window.__fr.length = 0); a.tts.length = 0; a.say(L[i][0]);
    const last = (L[i][3] || L[i][2].slice(-1)[0][0]).slice(-6).replace(/[？。]/g, ''); let ok = 0; for (let k = 0; k < 50 && !ok; k++) { await sleep(500); ok = a.tts.join('').includes(last.slice(0, 5)); }
    /* 等老師真的講完（聲音播完）再截圖、再回答；邊講邊答是另一個測試 */
    for (let k = 0; k < 60; k++) { await sleep(500); if (await a.L().evaluate(() => { const q = window.__triLive; return !!q && !q.playing(); })) break; }
    await sleep(1200); await a.sh(`${out}/${String(i + 1).padStart(2, '0')}.png`);
    if (i % 5 === 4) await cdp.send('HeapProfiler.collectGarbage'); const m = (await cdp.send('Performance.getMetrics')).metrics, g = x => (m.find(y => y.name === x) || {}).value;
    const fr = await a.L().evaluate(() => { const s = window.__fr.slice().sort((x, y) => x - y); return [s.filter(x => x > 50).length, Math.round(s[s.length - 1])]; });
    console.log(i + 1, L[i][1], ok ? '' : '沒念完', '請求', a.calls.filter(c => c.k === 'sbdraw').length - n, Math.round((Date.now() - t0) / 1000) + 's', '節點', g('Nodes'), '記憶體', Math.round(g('JSHeapUsedSize') / 1e6) + 'MB', '超過50ms的格', fr[0], '最長', fr[1], a.errs.length ? a.errs.splice(0).join(' ## ') : '');
    if (!ok) console.log(await a.L().evaluate(() => window.__triLog.text().split('\n').slice(-12).join('\n'))); }
  await a.close(); process.exit(); })();
