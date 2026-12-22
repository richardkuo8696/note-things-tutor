/* AI 用量點數（Richard 12/20：「一點大概就當作一塊錢的費用」，目前測試期無上限，但要看得到自己用了多少）
   - 每一筆「實際花費」照 帳號 × 台灣日期 × 項目 記在 D1 的 ledger 表（一筆 SQL 加上去，所有伺服器共用）。
   - 點數＝美元 × 匯率 ÷ 每點台幣。匯率改 Cloudflare 一般變數 USD_TWD（不填＝下面的 USD_TWD），不用改程式。
   - 上限開關（預設關）：一般變數 USER_DAY_PTS（每天幾點）、USER_MONTH_PTS（每月幾點），不填或 0＝無上限；設了就擋 Claude、千問語音、OCR。
   - 每日花費上限 DAILY_USD／QWEN_DAILY_USD 是防爆的保險，跟點數上限分開，照舊有效。

   項目（item）：
     claude-opus / claude-sonnet / claude-haiku  Claude 各模型（tin 輸入、tout 輸出、tcr 快取讀、tcw 快取寫，單位 token）
     search    Claude 網路搜尋（n＝次數）
     asr       千問聽寫（sec＝送上去的音訊秒數）
     tts       千問念稿（chars＝念的字數）
     ocr       千問文字辨識（n＝頁數）
     ocr-sum   講義摘要與目錄（qwen-flash）

   官方單價（美元，2026-12-19／20 查）：
     Claude（platform.claude.com 定價，每百萬 token）：Opus 5.5 輸入 4、輸出 20、快取讀 0.2；Sonnet 5.6／5.5 2／10／0.1；
       Haiku 5.5 0.1／0.5／0.01（一次請求超過 10 萬 token 改 0.5／2.5／0.05）。快取寫：5 分鐘＝輸入 × 1.25、1 小時＝輸入 × 2。網路搜尋每 1000 次 10。
     千問（Model Studio 國際站新加坡，docs.qwencloud.com 模型價格頁）：
       qwen-audio-3.1-asr-flash-streaming 輸入 0.93、輸出 0.70（每百萬 token）
       qwen-audio-3.1-tts-flash 輸入 0.23、輸出 1.87（每百萬 token；複製聲音沒有另外列價）
       qwen-vl-ocr 0.07／0.16、qwen-flash 0.05／0.40（每百萬 token，在 ocr.js）
     千問聽寫／念稿官方沒寫「一秒音訊幾個 token」，先用每秒 25 個估（聽寫每秒約 US$0.000026、念稿每字約 US$0.000011，
     和 /mnt/project-files/mixa-cost/每小時花費.md 同一套假設）；千問回的 task-finished 帶 usage 時，自動改用實際數字。 */

export const USD_TWD = 33;    // 美元 → 台幣（12/18 台銀約 33.1）。改這裡，或在 Cloudflare 設 USD_TWD
export const NTD_PER_POINT = 1;   // 1 點＝NT$1 的實際成本

/* Claude：美元／百萬 token（i 輸入、o 輸出、cr 快取讀；快取寫由輸入推）。只放行這幾個模型（worker.js 用它當白名單） */
export const CLAUDE_PRICE = {
  'claude-opus-5-5': { i: 4, o: 20, cr: 0.2, tag: 'claude-opus' },
  'claude-sonnet-5-6': { i: 2, o: 10, cr: 0.1, tag: 'claude-sonnet' },
  'claude-sonnet-5-5': { i: 2, o: 10, cr: 0.1, tag: 'claude-sonnet' },
  'claude-haiku-5-5': { i: 0.1, o: 0.5, cr: 0.01, tag: 'claude-haiku', long: { over: 100000, i: 0.5, o: 2.5, cr: 0.05 } } };
export const SEARCH_USD = 0.01;   // 網路搜尋每次

/* 一次 Claude 回應的用量 → 金額與帳本列 */
export function claudeItem(model, u) {
  const P = CLAUDE_PRICE[model]; if (!P || !u) return { usd: 0, rows: [] };
  const cc = u.cache_creation || {}, cw = u.cache_creation_input_tokens || 0;
  const cw1h = Math.min(cw, cc.ephemeral_1h_input_tokens || 0), cw5 = cw - cw1h;
  const tin = u.input_tokens || 0, cr = u.cache_read_input_tokens || 0, tout = u.output_tokens || 0;
  const p = P.long && tin + cr + cw > P.long.over ? P.long : P;
  const usd = (tin * p.i + cw5 * p.i * 1.25 + cw1h * p.i * 2 + cr * p.cr + tout * p.o) / 1e6;
  const rows = [{ item: P.tag, usd, n: 1, tin, tout, tcr: cr, tcw: cw }];
  const ns = (u.server_tool_use && u.server_tool_use.web_search_requests) || 0;
  if (ns) rows.push({ item: 'search', usd: ns * SEARCH_USD, n: ns });
  return { usd: usd + ns * SEARCH_USD, rows };
}

/* 千問語音。t＝每百萬 token [輸入, 輸出]；sec＝每秒；ch＝每字。模型名用「開頭符合」（複製聲音的代號是 qwen-audio-3.1-tts-flash-<名字>） */
const QW = [
  ['qwen-audio-3.1-asr-flash-streaming', { t: [0.93, 0.70], sec: 0.000026 }],
  ['qwen-audio-3.1-asr-flash', { t: [0.15, 0.47] }],
  ['qwen-audio-3.0-asr-flash-streaming', { sec: 0.00009 }],
  ['qwen3-asr-flash-realtime', { sec: 0.00009 }],
  ['fun-asr-realtime', { sec: 0.00009 }],
  ['qwen-audio-3.1-tts-flash', { t: [0.23, 1.87], ch: 0.000011 }],
  ['qwen-audio-3.1-tts-plus', { ch: 0.00003 }],
  ['qwen-audio-3.0-tts-flash', { ch: 0.000015 }],
  ['qwen-audio-3.0-tts-plus', { ch: 0.00002 }],
  ['cosyvoice-v3-flash', { ch: 0.000013 }],
  ['cosyvoice-v3-plus', { ch: 0.000026 }]];
const qwPrice = m => { m = String(m || ''); let best = null, len = 0; for (const [k, v] of QW) if (m.startsWith(k) && k.length > len) { best = v; len = k.length; } return best; };
export const QW_PRICE = {
  estAsrSec: 0.000026,   // 估計：每秒 25 個音訊 token × 0.93＋少量文字輸出
  estTtsChar: 0.000011,  // 估計：每字約 1 個文字 token × 0.23＋約 5.6 個音訊 token × 1.87
  /* 只有價目表上的模型（含複製聲音 qwen-audio-3.1-tts-flash-<名字>）可以用 */
  known(model) { return !!qwPrice(model); },
  /* 千問 task-finished 的 usage → 實際金額；看不懂就回 null（保留估計） */
  of(model, kind, us) {
    const P = qwPrice(model); if (!P || !us) return null;
    const tin = +(us.input_tokens || us.prompt_tokens || 0), tout = +(us.output_tokens || us.completion_tokens || 0);
    if (P.t && (tin || tout)) return { usd: (tin * P.t[0] + tout * P.t[1]) / 1e6, tin, tout };
    if (P.sec && +us.duration > 0) return { usd: +us.duration * P.sec, tin: 0, tout: 0 };
    if (P.ch && +us.characters > 0) return { usd: +us.characters * P.ch, tin: 0, tout: 0 };
    return null;
  } };

/* ---------- 帳本 ---------- */
const twDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const COLS = ['usd', 'n', 'tin', 'tout', 'tcr', 'tcw', 'sec', 'chars'];
const MEM = new Map();   // 沒有 D1 時的備援（只在這台伺服器、重啟歸零）
let ready = false;
async function ldb(env) {
  if (!env.DB) return null;
  if (!ready) { await env.DB.prepare('CREATE TABLE IF NOT EXISTS ledger (day TEXT NOT NULL, who TEXT NOT NULL, item TEXT NOT NULL, ' +
    COLS.map(c => c + ' REAL NOT NULL DEFAULT 0').join(', ') + ', PRIMARY KEY (day, who, item))').run(); ready = true; }
  return env.DB;
}
const rate = env => +env.USD_TWD > 0 ? +env.USD_TWD : USD_TWD;
const pts = (env, usd) => usd * rate(env) / NTD_PER_POINT;

/* 記幾列：rows＝[{item, usd, n, tin, tout, tcr, tcw, sec, chars}]（沒給的欄位當 0；usd 可以是負的＝補正估計） */
export async function record(env, who, rows) {
  rows = (rows || []).filter(r => r && r.item); if (!rows.length) return;
  const day = twDay(), w = String(who || '?').toLowerCase(), D = await ldb(env);
  if (!D) { rows.forEach(r => { const k = day + '|' + w + '|' + r.item, m = MEM.get(k) || { day, who: w, item: r.item }; COLS.forEach(c => { m[c] = (m[c] || 0) + (+r[c] || 0); }); MEM.set(k, m); }); return; }
  const sql = 'INSERT INTO ledger (day, who, item, ' + COLS.join(', ') + ') VALUES (?1, ?2, ?3, ' + COLS.map((_, i) => '?' + (i + 4)).join(', ') + ') ON CONFLICT(day, who, item) DO UPDATE SET ' +
    COLS.map((c, i) => c + ' = ' + c + ' + ?' + (i + 4)).join(', ');
  await D.batch(rows.map(r => D.prepare(sql).bind(day, w, r.item, ...COLS.map(c => +r[c] || 0))));
}

async function rowsOf(env, who, from, to) {
  const w = String(who || '?').toLowerCase(), D = await ldb(env);
  if (!D) return [...MEM.values()].filter(r => r.who === w && r.day >= from && r.day <= to);
  const r = await D.prepare('SELECT day, item, ' + COLS.join(', ') + ' FROM ledger WHERE who = ?1 AND day >= ?2 AND day <= ?3').bind(w, from, to).all();
  return r.results || [];
}
function sum(env, rows) {
  const by = {}; let usd = 0;
  rows.forEach(r => { const m = by[r.item] = by[r.item] || { item: r.item }; COLS.forEach(c => { m[c] = (m[c] || 0) + (+r[c] || 0); }); usd += +r.usd || 0; });
  const items = Object.values(by).map(m => ({ ...m, usd: +Math.max(0, m.usd).toFixed(6), pts: +pts(env, Math.max(0, m.usd)).toFixed(2) })).sort((a, b) => b.usd - a.usd);
  return { usd: +Math.max(0, usd).toFixed(6), pts: +pts(env, Math.max(0, usd)).toFixed(2), items };
}
const caps = env => ({ day: +env.USER_DAY_PTS > 0 ? +env.USER_DAY_PTS : 0, month: +env.USER_MONTH_PTS > 0 ? +env.USER_MONTH_PTS : 0 });

/* GET /usage → 今天、本月、本月每天 */
export async function usageReport(env, who) {
  const day = twDay(), mon = day.slice(0, 7);
  const rows = await rowsOf(env, who, mon + '-01', mon + '-31');
  const per = {}; rows.forEach(r => { per[r.day] = (per[r.day] || 0) + (+r.usd || 0); });
  return { ok: true, who: String(who || ''), day, month: mon, rate: rate(env), ntdPerPoint: NTD_PER_POINT,
    today: sum(env, rows.filter(r => r.day === day)), thisMonth: sum(env, rows),
    days: Object.keys(per).sort().map(d => ({ day: d, pts: +pts(env, Math.max(0, per[d])).toFixed(2) })),
    cap: caps(env), d1: !!env.DB,
    note: '千問聽寫／念稿官方沒寫一秒音訊幾個 token，先用估計，千問回報實際用量時自動改用實際數字' };
}

/* 點數上限：關著（預設）就直接回空字串，不查資料庫；超過回原因 */
export async function pointsOver(env, who) {
  const c = caps(env); if (!c.day && !c.month) return '';
  const day = twDay(), mon = day.slice(0, 7);
  const rows = await rowsOf(env, who, c.month ? mon + '-01' : day, day);
  const today = pts(env, rows.filter(r => r.day === day).reduce((a, r) => a + (+r.usd || 0), 0));
  const month = pts(env, rows.reduce((a, r) => a + (+r.usd || 0), 0));
  if (c.day && today >= c.day) return '今天的 AI 點數已用完（' + c.day + ' 點），明天再用';
  if (c.month && month >= c.month) return '這個月的 AI 點數已用完（' + c.month + ' 點）';
  return '';
}
