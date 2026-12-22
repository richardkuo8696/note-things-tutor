/* Note Things Service Worker
   VERSION 每次部署前由 /home/user/app/pwa_snip/stamp_sw.py 改寫（sw.js 內容有變，瀏覽器才會裝新版並觸發「已更新到新版」）。 */
const VERSION='v15loop-1797917400';
const APP='ntut-app-'+VERSION;          /* 版本化：index.html、manifest、圖示 */
const CDN='ntut-cdn-v1';                 /* 不隨版本清掉：Google Fonts、pdf.js（網址本身帶版本） */
const CORE=['./','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png'];
/* 絕不攔截、絕不快取：AI 與平板中轉 */
const NEVER=/(^|\.)(generativelanguage\.googleapis\.com|api\.anthropic\.com|script\.google\.com|googleusercontent\.com)$/;
const CDNHOST=/^(fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener('install',e=>{self.skipWaiting();
  e.waitUntil(caches.open(APP).then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))));});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==APP&&k!==CDN&&k!=='ntut-music-v1'&&k.startsWith('ntut-'))await caches.delete(k);
  await self.clients.claim();})());});

/* 12/22：頁面的程式分成 mixa/v/ 裡的檔案（檔名帶內容雜湊）。頁面和它的程式要成套：
   - 程式檔名一樣內容就一樣，存過就直接用；拿到的不是程式（部署後舊檔被刪，主機回網頁）當作 404，不可以存起來。
   - 新頁面要等它的程式全部存齊，才取代離線用的舊頁面；沒存齊就繼續留舊的那一套。 */
const HASHED=/\/mixa\/v\/[^/]+\.[0-9a-f]{10}\.js$/;
async function hashed(url){const c=await caches.open(APP);const hit=await c.match(url);if(hit)return hit;
  const r=await fetch(url,{credentials:'same-origin'});
  if(r.ok&&!/javascript/.test(r.headers.get('content-type')||''))return new Response('',{status:404});
  if(r.ok)await c.put(url,r.clone()).catch(()=>{});return r;}
async function keepPage(c,key,r){const html=await r.clone().text();
  const need=[...html.matchAll(/\bsrc="([^"]+\.[0-9a-f]{10}\.js)"/g)].map(m=>new URL(m[1],key).href).filter(u=>HASHED.test(u));
  const ok=await Promise.all(need.map(async u=>{try{await hashed(u);return !!(await c.match(u));}catch(e){return false;}}));
  if(ok.includes(false))return;
  await c.put(key,r);
  /* 這一頁的舊程式不再需要，刪掉免得越存越多 */
  const kind=(/\/app-(learn|notes)\.html$/.exec(key)||[])[1];if(!kind)return;
  const mine=new RegExp('/mixa/v/'+kind+'\\d+\\.');for(const q of await c.keys())if(mine.test(q.url)&&!need.includes(q.url))await c.delete(q);}

async function networkFirst(req,ev){const c=await caches.open(APP);
  { const u=new URL(req.url);if(u.searchParams.get('keep')==='1'){const o=await c.match(u.origin+u.pathname);if(o)return o;} }   /* 新的一套載不齊：先用上次存齊的 */
  try{const r=await fetch(req.url,{cache:'no-cache',credentials:'same-origin'});
    if(r&&r.redirected)return fetch(req);   /* 導覽請求不能回傳被轉址過的 response */
    if(r&&r.ok){const u=new URL(req.url);u.hash='';u.search='';ev.waitUntil(keepPage(c,u.href.endsWith('/index.html')?u.href.slice(0,-10):u.href,r.clone()).catch(()=>{}));}
    return r;}
  catch(err){const u=new URL(req.url);u.hash='';u.search='';const href=u.href.endsWith('/index.html')?u.href.slice(0,-10):u.href;
    return (await c.match(href))||(await c.match('./'))||new Response('<!doctype html><meta charset="utf-8"><title>Note Things</title><p style="font:16px sans-serif;padding:24px">目前離線，而且這台電腦還沒有存過 App。連上網路後再打開一次。</p>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8'}});}}
async function cacheFirst(req,name){const c=await caches.open(name);const hit=await c.match(req);if(hit)return hit;
  const r=await fetch(req);if(r&&(r.ok||r.type==='opaque'))c.put(req,r.clone()).catch(()=>{});return r;}
/* 12/22：以前比對時忽略 ?v=，新網址 x.js?v=2 會一直拿到舊的 x.js?v=1，改版後怎麼重開都是舊的。
   現在網址（含 ?v=）完全相同才用存檔；網頁明講不要用存檔（cache: no-cache／reload／no-store）就先走網路。離線時才退回同檔名的舊版。 */
async function staleWhileRevalidate(req){const c=await caches.open(APP);const old=()=>c.match(req,{ignoreSearch:true});
  const hit=/^(no-cache|reload|no-store)$/.test(req.cache)?null:await c.match(req);
  const net=fetch(req).then(r=>{if(r&&r.ok&&req.cache!=='no-store')c.put(req,r.clone()).catch(()=>{});return r;}).catch(async e=>{const o=hit||await old();if(o)return o;throw e;});
  if(hit){net.catch(()=>{});return hit;}return net;}

self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;
  let u;try{u=new URL(req.url);}catch(x){return;}
  if(u.protocol!=='https:'&&u.protocol!=='http:')return;           /* ws:, wss:, blob:, data: 不管 */
  if(NEVER.test(u.hostname))return;                                 /* AI、Apps Script：直接走網路 */
  if(u.origin===self.location.origin){
    if(req.mode==='navigate'||/\/(index\.html)?$/.test(u.pathname)){e.respondWith(networkFirst(req,e));return;}
    if(u.pathname.endsWith('/sw.js'))return;
    if(u.pathname.includes('/music/'))return;                         /* 鋼琴曲：頁面自己存在 ntut-music-v1，不重複快取 */
    if(HASHED.test(u.pathname)&&!u.search){e.respondWith(hashed(u.href));return;}
    e.respondWith(staleWhileRevalidate(req));return;}
  if(CDNHOST.test(u.hostname)||(u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/pdfjs-dist@'))){e.respondWith(cacheFirst(req,CDN));return;}
});
