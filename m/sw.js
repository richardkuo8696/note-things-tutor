/* 口袋家教 Service Worker。VERSION 由 m/stamp.py 依檔案內容改寫；快取名稱不用 ntut- 開頭，主程式的 SW 才不會把它清掉。 */
const VERSION='775f49967c0a';
const APP='pocket-'+VERSION;
const CORE=['./','app.js','kinema.js','s2t.js','worklet.js','manifest.webmanifest'];
const NEVER=/(^|\.)(generativelanguage\.googleapis\.com|api\.anthropic\.com)$/;
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(APP).then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))));});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('pocket-')&&k!==APP)await caches.delete(k);await self.clients.claim();})());});
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;let u;try{u=new URL(req.url);}catch(x){return;}
  if(u.origin!==self.location.origin||NEVER.test(u.hostname))return;
  if(u.pathname.endsWith('/sw.js'))return;
  e.respondWith((async()=>{const c=await caches.open(APP);const key=req.mode==='navigate'?'./':req;
    /* 版本化快取：安裝時已抓好同一版的所有檔案，先用快取（秒開、離線可開），沒有才走網路；課程資料 db.enc 第一次用到才存 */
    const hit=await c.match(key,{ignoreSearch:true});if(hit)return hit;
    try{const r=await fetch(req);if(r&&r.ok)c.put(req,r.clone()).catch(()=>{});return r;}catch(err){return hit||Response.error();}})());});
