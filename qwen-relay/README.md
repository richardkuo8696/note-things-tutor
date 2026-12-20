# Note Things 伺服器（Cloudflare Worker：qwen-relay）

網頁是公開的，所以 AI 金鑰只能放在伺服器。網頁先登入拿「通行證」，之後 Claude 和千問的請求都經過這裡，由這裡加上金鑰再轉出去。網頁本身沒有任何金鑰欄位（mixa/server.js）。

## 部署
- Cloudflare 的 Workers Builds 接這個 repo，根目錄 `qwen-relay/`，設定在 `wrangler.jsonc`；推上 main 就自動部署。
- 金鑰都在 Cloudflare → Workers & Pages → qwen-relay → Settings → Variables and Secrets，部署不會動到它們：
  - `ANTHROPIC_KEY`（Secret）Claude 金鑰
  - `DASHSCOPE_KEY`（Secret）千問金鑰
  - `ALLOWED_EMAILS`（Text）可以用 Google 登入的信箱，逗號分隔
  - `ACCESS_PASS`（Secret，可不填）通行密碼：App 裡不能用 Google 登入時用
  - `SESSION_SECRET`（Secret，可不填）簽通行證的密鑰；不填就由 ANTHROPIC_KEY 推出來
  - `DAILY_USD`（每天台灣時間 Claude 花費上限，預設 20）、`PER_MIN`（每分鐘請求上限，預設 150）
- D1 資料庫 `note-things-spend` 記每天花費（綁定名稱 DB）。

## 網址
- `POST /auth/google`、`POST /auth/pass` → 30 天通行證
- `GET /me` → 通行證是否有效、今天花了多少
- `POST /claude/v1/messages` → Anthropic（只放行 opus/sonnet/haiku 5.5；串流原樣回傳）
- `GET /ping`、`/ws`（`?p=通行證或通行密碼`）→ 千問即時語音
- `POST /ocr`（一頁圖 → 文字，qwen-vl-ocr）、`POST /ocr/sum`（逐頁文字 → 整份摘要、每頁一句、目錄，qwen-flash）→ 文字辨識；金鑰同 `DASHSCOPE_KEY`，花費算進同一個每日上限（`ocr.js`）

## 網站
Cloudflare Pages 專案接同一個 repo（根目錄 `/`、沒有建置指令）。`functions/_middleware.js` 讓整個網站要先登入（cookie `nt_sess`，向這台伺服器的 `/me` 確認），沒登入只看得到 `login.html`。
