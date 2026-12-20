/* 文字辨識（OCR）：講義照片、掃描版 PDF → 文字（Richard 12/20）
   上傳時只做一次：每頁文字＋每頁一句摘要＋整份目錄存回雲端（mixa/ocr.js 做），老師平常只讀文字，要看圖時才看那一頁。
   金鑰沿用千問聽寫那把 DASHSCOPE_KEY（百煉國際站，新加坡）；用量算進同一個每日花費上限（worker.js 傳進來的 spend）。

   POST /ocr      {image:"data:image/jpeg;base64,…"}           → {ok, text, usd}      一頁圖 → 文字（qwen-vl-ocr）
   POST /ocr/sum  {name, pages:["第 1 頁文字", …]}               → {ok, summary, pages:[一句摘要…], toc:[{t,p}], usd}   整份的摘要與目錄（qwen-flash）

   官方單價（2026-12 查，Model Studio 國際站新加坡，美元／百萬 token）：
     qwen-vl-ocr  輸入 0.07、輸出 0.16（一頁約 1,000–3,000 token，約 US$0.0003）
     qwen-flash   輸入 0.05、輸出 0.40（256K 以內）
   一般變數（可不填）：OCR_MODEL、SUM_MODEL 換模型；OCR_PER_MIN 每分鐘最多幾次（預設 120）；OCR_BASE 換上游網址。 */

const PRICE = { 'qwen-vl-ocr': [0.07, 0.16], 'qwen-vl-ocr-latest': [0.07, 0.16], 'qwen-vl-ocr-2025-11-20': [0.07, 0.16], 'qwen-flash': [0.05, 0.4], 'qwen3.5-flash': [0.1, 0.4] };
const MAX_IMG = 7 * 1024 * 1024;   // data URL 長度上限（約 5MB 的圖）
const MAX_PAGES = 120, PAGE_CHARS = 1500;
const R = { min: 0, n: 0 };

const OCR_PROMPT = '把圖片裡的文字照閱讀順序完整輸出，不要加任何說明。數學式用 LaTeX（行內 $…$、獨立一行 $$…$$），表格用 Markdown 表格，保留題號與標題層次。' +
  '圖片裡如果有電路圖、函數圖、示意圖、照片等文字表達不了的圖，在它的位置寫一行「[圖：這張圖是什麼，十五字內]」。看不清楚的字用 [?]。';
const SUM_PROMPT = '你會收到一份講義／考卷／筆記逐頁的文字（由 OCR 辨識，可能有錯字）。請只輸出一個 JSON 物件：' +
  '{"summary":"整份在講什麼，一到兩句","pages":["第 1 頁一句話摘要（25 字內）", …每頁一句，順序與頁數要和輸入完全一樣],"toc":[{"t":"章節或大題標題","p":開始的頁碼}]}。' +
  '摘要用繁體中文（台灣用語），專有名詞保留原文。目錄只列真正的大標題或大題，最多 30 項。空白頁的摘要寫「空白頁」。';

const base = env => (env.OCR_BASE || (env.WORKSPACE_ID ? 'https://' + env.WORKSPACE_ID.trim() + '.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1' : 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1')).replace(/\/+$/, '');
/* 點數帳本的一列（usage.js 的 record）：項目、頁數、token */
const ITEM = 'ocr', ITEM_SUM = 'ocr-sum';
const row = (item, model, u) => ({ item, n: 1, tin: (u && u.prompt_tokens) || 0, tout: (u && u.completion_tokens) || 0 });
const cost = (model, u) => { const p = PRICE[model] || [0.1, 0.4]; return u ? ((u.prompt_tokens || 0) * p[0] + (u.completion_tokens || 0) * p[1]) / 1e6 : 0; };

async function chat(env, body) {
  const r = await fetch(base(env) + '/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + String(env.DASHSCOPE_KEY || '').trim(), 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (e) {}
  if (!r.ok) { const m = (j.error && (j.error.message || j.error.code)) || j.message || t.slice(0, 200);
    const e = new Error(r.status === 401 || r.status === 403 ? '千問金鑰不能用在文字辨識（' + r.status + '）：' + m : '千問回 ' + r.status + '：' + m); e.status = r.status === 401 || r.status === 403 ? 502 : r.status; throw e; }
  return j;
}

export async function ocr(req, env, c, u, spend) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...c } });
  if (req.method !== 'POST') return json({ ok: false, error: '要用 POST' }, 405);
  if (!env.DASHSCOPE_KEY) return json({ ok: false, error: '伺服器還沒設定 DASHSCOPE_KEY' }, 500);
  const m = Math.floor(Date.now() / 60000); if (R.min !== m) { R.min = m; R.n = 0; }
  if (++R.n > (+env.OCR_PER_MIN > 0 ? +env.OCR_PER_MIN : 120)) return json({ ok: false, error: '一分鐘內辨識太多頁，稍等一下', retry: 1 }, 429);
  const over = await spend.over(); if (over) return json({ ok: false, error: String(over), cap: 1 }, 429);   // over＝擋下的原因（每日花費上限或點數上限）
  const body = await req.json().catch(() => null); if (!body) return json({ ok: false, error: '內容不是 JSON' }, 400);
  try {
    if (u.pathname === '/ocr') {
      const img = String(body.image || '');
      if (!/^data:image\/(jpeg|png|webp|bmp|gif);base64,/.test(img)) return json({ ok: false, error: '要給 data:image/…;base64 的圖' }, 400);
      if (img.length > MAX_IMG) return json({ ok: false, error: '圖太大，請縮小到 5MB 以內' }, 413);
      const model = env.OCR_MODEL || 'qwen-vl-ocr';
      const j = await chat(env, { model, max_tokens: 4096, messages: [{ role: 'user', content: [
        { type: 'image_url', image_url: { url: img }, min_pixels: 32 * 32 * 3, max_pixels: 32 * 32 * 2560 },
        { type: 'text', text: OCR_PROMPT }] }] });
      const usd = cost(model, j.usage); await spend.add(usd, row(ITEM, model, j.usage));
      let text = String((((j.choices || [])[0] || {}).message || {}).content || '');
      text = text.replace(/^\s*```[a-z]*\n?/i, '').replace(/\n?```\s*$/, '').trim();
      return json({ ok: true, text, usd: +usd.toFixed(6) });
    }
    if (u.pathname === '/ocr/sum') {
      const pages = (Array.isArray(body.pages) ? body.pages : []).slice(0, MAX_PAGES).map(x => String(x || '').slice(0, PAGE_CHARS));
      if (!pages.length) return json({ ok: false, error: '沒有頁面文字' }, 400);
      const model = env.SUM_MODEL || 'qwen-flash';
      const doc = '檔名：' + String(body.name || '').slice(0, 120) + '\n共 ' + pages.length + ' 頁\n\n' + pages.map((t, i) => '=== 第 ' + (i + 1) + ' 頁 ===\n' + (t.trim() || '（空白）')).join('\n\n');
      const j = await chat(env, { model, max_tokens: Math.min(8000, 400 + pages.length * 60), enable_thinking: false, response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: SUM_PROMPT }, { role: 'user', content: doc }] });
      const usd = cost(model, j.usage); await spend.add(usd, row(ITEM_SUM, model, j.usage));
      const t = String((((j.choices || [])[0] || {}).message || {}).content || '');
      let o = {}; try { o = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) {}
      const ps = Array.isArray(o.pages) ? o.pages.map(x => String(x || '').slice(0, 80)) : [];
      while (ps.length < pages.length) ps.push('');
      const toc = (Array.isArray(o.toc) ? o.toc : []).slice(0, 30).map(x => ({ t: String((x && x.t) || '').slice(0, 60), p: Math.max(1, Math.min(pages.length, +(x && x.p) || 1)) })).filter(x => x.t);
      return json({ ok: true, summary: String(o.summary || '').slice(0, 300), pages: ps.slice(0, pages.length), toc, usd: +usd.toFixed(6) });
    }
    return json({ ok: false, error: '沒有這個網址' }, 404);
  } catch (e) { return json({ ok: false, error: e.message }, e.status && e.status >= 400 && e.status !== 401 ? e.status : 502); }
}
