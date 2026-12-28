/* 筆記的 AI 筆與問問題分流（app/ask-route.md）。node app/test/ask.js [截圖資料夾]
   全部用假回答：檢查哪一種問題送到哪個模型、交棒時畫面不會露出 HANDOVER、AI 筆的數值是 App 算的、算不出來會退回原本的流程。 */
const { open, sleep } = require('./h'); const dir = process.argv[2];
let bad = 0; const ok = (n, c, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(x).slice(0, 400))); if (!c) bad++; };
(async () => {
  const a = await open({ touch: true }); await a.pg.mainFrame().evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N();
  await N.evaluate(() => { const e = __hnqEditor(), p = e.doc.pages[0], pts = []; for (let k = 0; k < 40; k++) pts.push({ x: 300 + k * 3, y: 300 + Math.sin(k / 4) * 30, p: .5 }); e.doc.commit({ kind: 'strokes', removed: [], added: [{ id: 'a', pageId: p.id, kind: 'pen', createdAt: 0, style: { width: 4, opacity: 1, thinning: .6, smoothing: .55, streamline: .4, color: '#1d1d1f', brush: 'fountain' }, points: pts }] });
    window.__log = []; __hnqAsk.subscribe(() => { const t = __hnqAsk.get().turns.at(-1); if (t && t.role === 'assistant') __log.push(t.text); }); });
  await sleep(400); await N.evaluate(() => document.getElementById('nqAI').click()); await sleep(1200);
  const box = N.locator('input[placeholder="問這一頁"]').first(), idle = async () => { for (let i = 0; i < 80 && await N.evaluate(() => __hnqAsk.get().busy); i++) await sleep(150); };
  const short = c => (/haiku/.test(c.model) ? 'H' : 'S') + (c.bd.tools || []).length + (JSON.stringify(c.bd.messages).includes('"image"') ? 'i' : '');
  const go = async (f, fake) => { const n = a.calls.length; a.st.claude = fake; await N.evaluate(() => { __log.length = 0; }); await f(); await sleep(400); await idle(); await sleep(200);
    const s = await N.evaluate(() => { const s = __hnqAsk.get(), t = s.turns.at(-1); return { text: t && t.role === 'assistant' ? t.text : null, err: s.error, log: __log.slice() }; }); return { ...s, seq: a.calls.slice(n).filter(c => /notes|haiku|sonnet/.test(c.model)).map(short).join(' '), calls: a.calls.slice(n) }; };
  const ask = (q, fake) => go(async () => { await box.fill(q); await box.press('Enter'); }, fake);
  const pen = fake => go(() => N.evaluate(() => { const e = __hnqEditor(); e.events.emit('aiRegion', { pageId: e.doc.pages[0].id, rect: { x: 280, y: 250, w: 200, h: 100 } }); }), fake);
  let r;
  r = await ask('動能公式', () => '$K=\\frac{1}{2}mv^2$'); ok('簡單 → 只用 Haiku、不附圖', r.seq === 'H1' && /frac/.test(r.text), r);
  ok('Haiku 用最低力度', r.calls[0].bd.output_config.effort === 'low', r.calls[0].bd.output_config);
  r = await ask('python 的 -7//2 是多少', bd => /haiku/.test(bd.model) ? 'HANDOVER' : '答案是 $-4$。'); ok('Haiku 交棒 → Sonnet 接手', r.seq === 'H1 S2i' && /-4/.test(r.text), r); ok('交棒時畫面沒出現 HANDOVER', !r.log.some(t => /HAND|^H/.test(t)), r.log);
  r = await ask('折射率是什麼意思', bd => /haiku/.test(bd.model) ? '這個問題要看情況。HANDOVER' : '光速的比值。'); ok('寫到一半才交棒也會換', r.seq === 'H1 S2i' && r.text === '光速的比值。', r);
  r = await ask('為什麼 10^-8 M 的 HCl pH 不是 8？', () => '因為水也會解離。'); ok('難題 → 直接 Sonnet、附圖、只帶計算機', r.seq === 'S2i', r);
  ok('難題看得到前面的對話', r.calls[0].bd.messages.length > 3, r.calls[0].bd.messages.length);
  r = await ask('幫我再加一頁', () => '好了。'); ok('操作 App → 原本的完整工具', /^S(?:9|1\d)i$/.test(r.seq), r);
  r = await ask('這頁有點擠，弄寬鬆一點', bd => bd.tools.length < 5 ? { tool: 'app_action' } : '已經改好。'); ok('分錯的操作 → 自動換成有工具的', /^S2i S(?:9|1\d)i$/.test(r.seq) && r.text === '已經改好。', r); ok('不算錯誤', !r.err, r.err);
  let k = 0; r = await ask('求 $\\sqrt{2}$ 的近似值', () => k++ ? '約 $1.414$。' : { tool: 'calculate', input: { expression: 'sqrt(2)' } }); ok('計算機工具可用', r.seq === 'S2i S2i' && JSON.stringify(r.calls[1].bd.messages).includes('1.41421356'), r);
  r = await pen(() => '{"read":"\\\\frac{12}{4.7k\\\\Omega}","calc":"12/4.7e3","unit":"A","sure":true}'); ok('AI 筆 → 一次請求、App 算', r.seq === 'S0i' && /答案：2\.55319 mA$/.test(r.text) && /\\frac\{12\}/.test(r.text), r);
  if (dir) { await sleep(900); await a.pg.screenshot({ path: dir + '/pen.png' }); }
  const num = await N.evaluate(() => document.getElementById('ngNum')?.textContent || ''); console.log('     小卡：' + num);
  r = await pen(() => '{"read":"\\frac{1}{2}+\\sqrt{9}","calc":"1/2+sqrt(9)","unit":"","sure":false}'); ok('LaTeX 少寫反斜線也讀得到、不確定會說', /\\frac\{1\}\{2\}\+\\sqrt\{9\}/.test(r.text) && /不太確定/.test(r.text) && /答案：3\.5$/.test(r.text), r);
  r = await pen(bd => bd.tools ? 'x = 3\n答案：3' : '{"read":"2x=6","calc":"","unit":"","sure":true}'); ok('沒有算式 → 原本的流程', r.seq === 'S0i S1i' && /答案：3/.test(r.text), r);
  r = await pen(bd => bd.tools ? '答案：7' : '{"read":"a","calc":"foo(3)","unit":""}'); ok('算式算不動 → 原本的流程', r.seq === 'S0i S1i', r);
  a.st.fail = 529; r = await pen(null); a.st.fail = 0; ok('伺服器忙 → 有「再送一次」', !!r.err && await N.evaluate(() => !!window.__nqRe), r);
  r = await go(() => N.evaluate(() => window.__nqRe()), () => '{"read":"3+4","calc":"3+4","unit":""}'); ok('再送一次仍是 AI 筆', r.seq === 'S0i' && /答案：7$/.test(r.text), r);
  await N.evaluate(() => localStorage.setItem('nt_ask', 'old')); r = await ask('動能公式', () => '舊'); ok('nt_ask=old 退回原本', /^S(?:9|1\d)i$/.test(r.seq), r); await N.evaluate(() => localStorage.removeItem('nt_ask'));
  /* 按停止 */
  await N.evaluate(() => { __log.length = 0; }); a.st.claude = async () => { await sleep(2500); return '晚到'; }; const n = a.calls.length; await box.fill('慣性是什麼'); await box.press('Enter'); await sleep(500); const st = N.locator('button[aria-label*="停"]').first(); if (await st.count()) { await st.click(); await sleep(600); ok('按停止就停、不會再送 Sonnet', !(await N.evaluate(() => __hnqAsk.get().busy)) && a.calls.length === n + 1, a.calls.slice(n).map(short)); } else console.log('     找不到停止鍵，略過');
  ok('沒有程式錯誤', !a.errs.length, a.errs); await a.close(); console.log(bad ? bad + ' 項失敗' : '全部通過'); process.exit(bad ? 1 : 0);
})();
