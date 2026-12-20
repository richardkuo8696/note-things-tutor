/* 雲端空間（Cloudflare R2）：每個帳號一個資料夾（Richard 12/20 要的）。
   為什麼放在這個 Worker：登入（通行證）已經在這裡，同一張通行證就能確定「你是誰」，每個人只碰得到自己的資料夾。
   綁定：R2 儲存桶綁成 FILES（沒綁就回 503，網頁會顯示「雲端空間還沒開通」）。

   資料夾（R2 裡的鍵＝u/<帳號代號>/<路徑>，帳號代號＝SHA-256(email) 前 16 碼，不把 email 寫進鍵）：
     up/<科目>/<檔名>     使用者自己上傳的講義、文件、照片：算進容量（預設 300MB，FILE_QUOTA_MB 可改），單檔 20MB，不收影片／音檔
     study/…              學習檔案、上課紀錄、精華課聲音：App 自動存，不算進上傳容量；另有安全上限（STUDY_MB，預設 500MB）
     study/lessons/       上課紀錄只留最近 50 堂（LESSON_KEEP 可改）；study/lessons/pins.json 裡釘選的不會被自動刪

   網址（都要通行證，Authorization: Bearer）：
     GET    /files                 → 檔案清單＋用量
     GET    /files/<路徑>[?dl=1]    → 下載（dl=1 以附件下載）
     PUT    /files/<路徑>          → 上傳（本文就是檔案內容，Content-Type 照檔案）
     DELETE /files/<路徑>          → 刪除
   之後要賣加購容量：D1 建 storage_plan(uid TEXT PRIMARY KEY, mb INTEGER)，這裡會自動讀（沒有這張表就用預設）。 */

const MB = 1024 * 1024;
const UP_EXT = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'heic', 'heif', 'bmp', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'odt', 'odp', 'ods', 'rtf', 'txt', 'md', 'csv', 'json'];
const STUDY_EXT = ['json', 'bin', 'audio'];
const enc = new TextEncoder();

const extOf = p => { const m = /\.([a-z0-9]{1,8})$/i.exec(p); return m ? m[1].toLowerCase() : ''; };
const limits = env => ({ quota: (+env.FILE_QUOTA_MB || 300) * MB, file: (+env.FILE_MAX_MB || 20) * MB, study: (+env.STUDY_MB || 500) * MB, keep: +env.LESSON_KEEP || 50 });

/* 帳號代號：通行密碼登入的人＝主人（ALLOWED_EMAILS 第一個） */
async function uidOf(env, who) {
  let w = String(who || '').toLowerCase();
  if (w === 'pass') w = String(env.ALLOWED_EMAILS || '').split(',')[0].trim().toLowerCase() || 'pass';
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('nt-files|' + w)));
  return [...h.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* 路徑檢查：只能 up/ 或 study/ 開頭，不能有 ..、空段、控制字元 */
function cleanPath(raw) {
  let p; try { p = decodeURIComponent(raw); } catch (e) { return null; }
  if (!p || p.length > 400 || /[\u0000-\u001f\u007f\\]/.test(p)) return null;
  const seg = p.split('/');
  if (seg.length < 2 || seg.length > 6 || seg.some(s => !s || s === '.' || s === '..' || s.length > 160)) return null;
  if (seg[0] !== 'up' && seg[0] !== 'study') return null;
  return p;
}

async function quotaOf(env, uid) {
  const L = limits(env);
  if (env.DB) { try { const r = await env.DB.prepare('SELECT mb FROM storage_plan WHERE uid = ?').bind(uid).first(); if (r && +r.mb > 0) return +r.mb * MB; } catch (e) {} }
  return L.quota;
}

async function listAll(env, pre) {
  const out = []; let cursor;
  for (let i = 0; i < 20; i++) {
    const r = await env.FILES.list({ prefix: pre, cursor, include: ['httpMetadata', 'customMetadata'] });
    for (const o of r.objects) out.push(o);
    if (!r.truncated) break; cursor = r.cursor;
  }
  return out;
}

function usage(objs, pre) {
  let up = 0, study = 0;
  for (const o of objs) { const k = o.key.slice(pre.length); if (k.startsWith('up/')) up += o.size; else study += o.size; }
  return { up, study };
}

const lessonId = k => { const m = /^study\/lessons\/([^/]+?)\.json$/.exec(k); return m && !/\.hl$/.test(m[1]) && m[1] !== 'pins' ? m[1] : null; };

/* 上課紀錄超過 50 堂：刪最舊、沒釘選的（連同精華稿和聲音） */
async function prune(env, pre, objs, keep) {
  const ids = [...new Set(objs.map(o => lessonId(o.key.slice(pre.length))).filter(Boolean))].sort();
  if (ids.length <= keep) return [];
  let pins = [];
  try { const p = await env.FILES.get(pre + 'study/lessons/pins.json'); if (p) pins = (await p.json()).ids || []; } catch (e) {}
  const drop = [], free = ids.filter(id => !pins.includes(id));
  let n = ids.length;
  for (const id of free) { if (n <= keep) break; drop.push(id); n--; }
  const keys = [];
  for (const id of drop) for (const o of objs) { const k = o.key.slice(pre.length); if (k.startsWith('study/lessons/' + id + '.')) keys.push(o.key); }
  if (keys.length) await env.FILES.delete(keys);
  return drop;
}

export async function files(req, env, c, u, who) {
  const H = { 'content-type': 'application/json; charset=utf-8', ...c };
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: H });
  if (!env.FILES) return J({ ok: false, setup: true, error: '雲端空間還沒開通（伺服器還沒接上 R2 儲存空間）' }, 503);
  const uid = await uidOf(env, who.w), pre = 'u/' + uid + '/', L = limits(env);

  if (u.pathname === '/files' || u.pathname === '/files/') {
    if (req.method !== 'GET') return J({ ok: false, error: '不支援' }, 405);
    const objs = await listAll(env, pre), us = usage(objs, pre), quota = await quotaOf(env, uid);
    const lessons = new Set(objs.map(o => lessonId(o.key.slice(pre.length))).filter(Boolean)).size;
    return J({ ok: true, used: us.up, quota, study: us.study, studyCap: L.study, maxFile: L.file, keep: L.keep, lessons, types: UP_EXT,
      files: objs.map(o => ({ path: o.key.slice(pre.length), size: o.size, t: +new Date(o.uploaded), type: (o.httpMetadata && o.httpMetadata.contentType) || '', m: o.customMetadata || {} })) });
  }

  const path = cleanPath(u.pathname.slice(7));
  if (!path) return J({ ok: false, error: '路徑不對' }, 400);
  const key = pre + path, area = path.split('/')[0], ext = extOf(path), name = path.split('/').pop();

  if (req.method === 'GET') {
    const o = await env.FILES.get(key);
    if (!o) return J({ ok: false, error: '找不到這個檔案' }, 404);
    const h = new Headers(c);
    h.set('content-type', (o.httpMetadata && o.httpMetadata.contentType) || 'application/octet-stream');
    h.set('content-length', String(o.size)); h.set('x-content-type-options', 'nosniff'); h.set('cache-control', 'private, no-store');
    h.set('content-security-policy', "default-src 'none'; sandbox");
    h.set('content-disposition', (u.searchParams.get('dl') ? 'attachment' : 'inline') + "; filename*=UTF-8''" + encodeURIComponent(name));
    return new Response(o.body, { headers: h });
  }

  if (req.method === 'DELETE') { await env.FILES.delete(key); return J({ ok: true }); }

  if (req.method === 'PUT') {
    const ct = (req.headers.get('content-type') || '').toLowerCase();
    if (area === 'up') {
      if (/^(video|audio)\//.test(ct) || !UP_EXT.includes(ext)) return J({ ok: false, code: 'type', error: '這種檔案不能放雲端（只收 PDF、圖片、Word、PowerPoint、Excel、文字檔；不收影片和音檔）' }, 415);
    } else if (!STUDY_EXT.includes(ext)) return J({ ok: false, code: 'type', error: '學習資料只收 json／bin' }, 415);
    const len = +req.headers.get('content-length') || 0;
    if (len > L.file) return J({ ok: false, code: 'size', error: '單一檔案最多 ' + Math.round(L.file / MB) + 'MB' }, 413);
    const body = await req.arrayBuffer();
    if (body.byteLength > L.file) return J({ ok: false, code: 'size', error: '單一檔案最多 ' + Math.round(L.file / MB) + 'MB' }, 413);
    const objs = await listAll(env, pre), us = usage(objs, pre);
    const old = objs.find(o => o.key === key), was = old ? old.size : 0;
    if (area === 'up') {
      const quota = await quotaOf(env, uid);
      if (us.up - was + body.byteLength > quota) return J({ ok: false, code: 'quota', used: us.up, quota, error: '雲端空間不夠：已用 ' + (us.up / MB).toFixed(1) + 'MB／' + Math.round(quota / MB) + 'MB，這個檔案 ' + (body.byteLength / MB).toFixed(1) + 'MB' }, 507);
    } else if (us.study - was + body.byteLength > L.study) {
      return J({ ok: false, code: 'study', error: '學習資料超過安全上限，請刪掉一些舊的上課紀錄' }, 507);
    }
    await env.FILES.put(key, body, { httpMetadata: { contentType: ct || 'application/octet-stream' }, customMetadata: { upd: String(Date.now()) } });
    let pruned = [];
    if (lessonId(path) && !old) pruned = await prune(env, pre, objs.concat([{ key, size: body.byteLength }]), L.keep);
    return J({ ok: true, path, size: body.byteLength, used: area === 'up' ? us.up - was + body.byteLength : us.up, pruned });
  }
  return J({ ok: false, error: '不支援' }, 405);
}
