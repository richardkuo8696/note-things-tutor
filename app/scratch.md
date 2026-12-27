# 塗一塗擦掉（12/27）

Richard：拿筆快速轉圈圈就把字消掉。預設版不開，其他廠商本來有的才開；都可以在設定自己改。

- 程式只有 `app/scratch.js`。設定「筆記操作」的「筆的手勢」：每種操作各記一份 `nt_rub_<App>`，沒改過就沒有這個值。
- 引擎的掛鉤：`commitDraft()` 和放大書寫（stick.js）放開筆時問 `window.__ntScratch(編輯器, 這一筆)`，回 true 就不留下這一筆。沒有這支程式時什麼都不會發生。
- 復原一次，擦掉的全部回來。只擦筆的字，不擦螢光筆；用螢光筆塗也不會擦。便利貼、膠帶蓋住的不擦。

## 各家
| App | 預設 | 來源 |
|---|---|---|
| Goodnotes | 開 | support.goodnotes.com 7443501398671：用筆工具密集地塗過去 |
| OneNote | 開 | support.microsoft.com「Ink faster with gestures」：繞圈或鋸齒 |
| Apple 備忘錄 | 開，塗完要停一下 | support.apple.com 121259：Scratch and hold |
| Notability、Samsung Notes | 關 | 官方說明沒有寫 |
| Note Things | 關 | Richard 指定 |

## 怎樣才算在擦（全部符合）
1. 用筆，來回至少五趟，一秒五趟以上，整體夠快：慢慢畫的線圈、陰影線不算。
2. 底下真的有筆跡被橫切三次以上；那一筆大部分都在塗的範圍裡才擦，只碰到一角的長線、座標軸不動。
3. 底下的線不能都貼著外圍：在幫畫好的框、圓塗黑。
4. 中間空的不算：在圈重點。
5. 底下只有塗黑、陰影線：再塗一層是加深。所以要擦掉整塊塗黑得用橡皮擦。

檢查：`node app/test/scratch-geo.js`（25 種畫法各 200 次，不該擦的一次都不能擦）、`node app/test/scratch.js`（真的在紙上塗）。

## 整個拿掉
這個動作有專利訴訟（見 gest.md）。Richard 12/27 22:18 決定上架版也可以帶，但要能單獨拿掉：
- `app/build.py` 把 `SCRATCH` 改成空字串再重建；或
- 在做好的頁面和 `mixa/v/*.js` 裡刪掉 `/*NT_RUB*/` 到 `/*NT_RUB_END*/` 之間（含）。
拿掉後設定的開關也會一起消失，其他功能不受影響。

拿掉這個功能時，`app/opstyle.js` 裡 onenote 的名稱「塗抹」、動作句和小動畫也要換掉（例如改成「停住」：畫完停住變形狀）。
