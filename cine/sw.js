/* 3D 測試版自己的 Service Worker（範圍只有 cine/）。
   網站根目錄的 sw.js 會把 .js 檔用「先給舊快取、背景再更新」並忽略 ?v= 版本號，
   結果新頁面一直配到舊程式。範圍較小的這個 worker 會取代它管 cine/ 底下的頁面，
   而且不攔截任何請求（沒有 fetch 處理），所以程式檔一律照瀏覽器正常規則跟伺服器拿，?v= 版本號才有效。 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
