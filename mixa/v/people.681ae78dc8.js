/* 真實歷史人物的肖像（剪紙場景用）。只收公有領域或 CC0 的圖，先存好、檔案小，上課時不上網找。
   圖只做去背、剪紙邊、調色，不改長相。加人：圖放 mixa/people/名字.webp，在這裡加一行，出處寫進 mixa/people/CREDITS.md。
   re 要整個名字才認（避免「路易十四」拿到路易十六的臉）；cap 一定要寫清楚是當時畫的還是後人做的 */
window.PEOPLE = [
  { k: 'louis16', re: /路易\s*十六|Louis\s*XVI(?!I)/i, w: 478, h: 512, cap: '1790 年畫像' },
  { k: 'robespierre', re: /羅伯斯比爾?|Robespierre/i, w: 380, h: 512, cap: '後人做的浮雕像' },
  { k: 'napoleon', re: /拿破[崙侖](?!\s*三世)|Napol[eé]on(?!\s*III)/i, w: 331, h: 512, cap: '1810 年畫像' },
  { k: 'faraday', re: /法拉第|Faraday/i, w: 429, h: 512, cap: '1852 年版畫' },
  { k: 'chamberlain', re: /張伯倫|Neville\s*Chamberlain/i, w: 405, h: 512, cap: '1932 年畫像' },
  { k: 'eisenhower', re: /艾森豪|Eisenhower/i, w: 437, h: 512, cap: '1945 年照片' },
  { k: 'caocao', re: /曹操|曹孟德|Cao\s*Cao/i, w: 432, h: 512, cap: '明代人畫的' },
  { k: 'liubei', re: /劉備|劉玄德|Liu\s*Bei/i, w: 360, h: 512, cap: '唐代人畫的' },
  { k: 'sunquan', re: /孫權|孫仲謀|Sun\s*Quan/i, w: 332, h: 512, cap: '唐代人畫的' }
];
