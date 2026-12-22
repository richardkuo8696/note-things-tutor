# 「一條線」介面

Richard 12/22：先在測試版 `line.html` 試過，說「非常有特色」，同一天說「把新的 UI 介面直接加到正式版」。

- `app/build.py` 把 `line-ui.js` 寫進 `app-learn.html`、`app-phone.html` 的最後面，`line-glow.js` 寫在 `<head>`，並把 MIX A 的 `const WAIT=(()=>{` 換成優先用 `__lnGlow`（不是剛好一處時建置會停下來）。改了這兩支要重跑 `python3 app/build.py`。
- 回到原本介面：外框「⋯」或設定裡的「一條線介面」，存在 `nt_line`（0＝關，連思考中的動畫也回到原本的）。
- 只加一層：讀 body 狀態、`#sbOutline`、`#sbOv` 的分鏡 iframe、`__mixResume._data()`；送話一律走 `__qsend`。不改上課核心。
- 首頁圖形在 `G`（起點終點都在基準線上的一筆畫），`A` 是寬高比，`DOT` 是主題色重點，`KW` 是關鍵字（具體的排前面）；同一頁不重複。
- 光暈什麼時候亮看回合真實狀態（`line-glow.js` 的 `tick()`）：確認講完才亮、第一張圖或老師開口就收，一題一次。
- 下一版的測試在 `line.html`（`line/`）。
