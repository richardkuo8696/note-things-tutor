/* 3D 測試版自己的 Service Worker（只管 cine2/）：不攔截請求，避免網站根目錄的 sw.js 拿舊程式配新頁面。 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
