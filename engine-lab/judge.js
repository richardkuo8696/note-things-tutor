// 評審：每題每一段，看「學生實際看到的」截圖＋旁白，判斷有沒有一次過（PASS／FAIL）＋1–5 分
// 用法：node judge.js [out-v2 資料夾]      評審模型預設 claude-opus-5-5（JUDGE_MODEL 可改）
const fs = require('fs'), path = require('path');
const KEY = process.env.ANTHROPIC_API_KEY, BASE = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
const JM = process.env.JUDGE_MODEL || 'claude-opus-5-5';
if (!KEY) { console.error('請先設定環境變數 ANTHROPIC_API_KEY'); process.exit(1); }
const OUT = path.resolve(process.argv[2] || path.join(__dirname, 'out-v2'));
const RUBRIC = fs.readFileSync(path.join(__dirname, 'RUBRIC.md'), 'utf8');

async function ask(content) {
  for (let k = 0; ; k++) {
    const r = await fetch(BASE + '/v1/messages', { method: 'POST', headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: JM, max_tokens: 4000, output_config: { effort: 'high' }, messages: [{ role: 'user', content }] }) });
    if (r.status === 200) { const j = await r.json(); return j.content.filter(c => c.type === 'text').map(c => c.text).join(''); }
    if ((r.status === 429 || r.status >= 500) && k < 4) { await new Promise(s => setTimeout(s, 3000 * (k + 1))); continue; }
    throw new Error('API ' + r.status + ' ' + (await r.text()).slice(0, 300));
  }
}

(async () => {
  const rows = [], tasks = [];
  for (const id of fs.readdirSync(OUT).filter(d => fs.existsSync(path.join(OUT, d, 'result.json'))).sort()) {
    const r = JSON.parse(fs.readFileSync(path.join(OUT, id, 'result.json'), 'utf8'));
    const segs = [...new Set(r.frames.map(f => f.seg))];
    for (const s of segs) tasks.push(async () => {
      const fr = r.frames.filter(f => f.seg === s);
      const content = [{ type: 'text', text: RUBRIC + `\n\n學生的問題：${r.q}\n整堂課的計畫：${(r.plan || []).join(' / ')}\n這是第 ${s} 段（共 ${segs.length} 段），只評這一段。以下依播放順序是每一格最後的畫面與旁白。` }];
      fr.forEach((f, i) => { content.push({ type: 'text', text: `第 ${i + 1} 格旁白：${f.say}` }); content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: fs.readFileSync(path.join(OUT, id, f.file)).toString('base64') } }); });
      content.push({ type: 'text', text: '最後只輸出一行 JSON：{"pass":true或false,"score":1到5,"why":"一句話：沒過的話是哪一格、什麼問題"}' });
      let v; try { const t = await ask(content); v = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { v = { pass: null, score: null, why: '評審失敗：' + e.message }; }
      rows.push({ id, seg: s, frames: fr.length, ...v });
      console.log(id, '第', s, '段', v.pass ? 'PASS' : 'FAIL', v.score, v.why);
    });
  }
  const N = +(process.env.JOBS || 4); let k = 0;
  await Promise.all(Array.from({ length: N }, async () => { while (k < tasks.length) await tasks[k++](); }));
  rows.sort((a, b) => a.id.localeCompare(b.id) || a.seg - b.seg);
  fs.writeFileSync(path.join(OUT, 'judge.json'), JSON.stringify(rows, null, 1));
  const by = s => rows.filter(x => x.seg === s), pc = a => `${a.filter(x => x.pass).length}/${a.length}`;
  const avg = a => (a.reduce((p, x) => p + (x.score || 0), 0) / (a.length || 1)).toFixed(2);
  console.log('\n=== 一次過 ===');
  for (const s of [1, 2, 3]) if (by(s).length) console.log(`第 ${s} 段 ${pc(by(s))}（平均 ${avg(by(s))} 分）`);
  const ids = [...new Set(rows.map(x => x.id))];
  console.log(`整堂課全部段都過：${ids.filter(i => rows.filter(x => x.id === i).every(x => x.pass)).length}/${ids.length}`);
})();
