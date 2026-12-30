# Note Things 伺服器（Cloudflare Worker：qwen-relay）

網頁是公開的，所以 AI 金鑰只能放在伺服器。網頁先登入拿「通行證」，之後 Claude 和千問的請求都經過這裡，由這裡加上金鑰再轉出去。網頁本身沒有任何金鑰欄位（mixa/server.js）。

## 部署
- Cloudflare 的 Workers Builds 接這個 repo，根目錄 `qwen-relay/`，設定在 `wrangler.jsonc`；推上 main 就自動部署。
- 金鑰都在 Cloudflare → Workers & Pages → qwen-relay → Settings → Variables and Secrets，部署不會動到它們：
  - `ANTHROPIC_KEY`（Secret）Claude 金鑰
  - `DASHSCOPE_KEY`（Secret）千問金鑰
  - `ALLOWED_EMAILS`（Text）可以用 Google 登入的信箱，逗號分隔
  - `ACCESS_PASS`（Secret，可不填）通行密碼：App 裡不能用 Google 登入時用
  - `SESSION_SECRET`（Secret，強烈建議設）簽通行證的密鑰；不填就由 ANTHROPIC_KEY 推出來（換 Claude 金鑰＝所有人重新登入）
  - `DAILY_USD`（每天台灣時間 Claude 花費上限，預設 20）、`QWEN_DAILY_USD`（每天千問語音上限，預設 5）、`PER_MIN`（每台伺服器每分鐘請求上限，預設 150）
  - `LEGACY_PASS_URL`（設 1 才讓舊頁面在網址 ?p= 放通行密碼；預設不收）
- D1 資料庫 `note-things-spend`（綁定名稱 DB）：每天花費（spend，Claude 用日期、千問用 qw:日期；先預扣後結算）、撤銷名單（revoked、sess_min）、猜密碼次數（fails）、雲端用量（usage）。

## 網址
- `POST /auth/google`、`POST /auth/pass` → 30 天通行證（密碼：同 IP 一小時錯 8 次、全站錯 40 次就暫停一小時）
- `POST /auth/logout`（`{all:true}`＝這個帳號所有裝置）→ 通行證失效
- `GET /me` → 通行證是否有效、今天 Claude 和語音各花了多少（`?lite=1` 只驗證）
- `POST /claude/v1/messages` → Anthropic（只放行 opus/haiku 5.5、sonnet 5.6/5.5；串流原樣回傳）
- `GET /ping`、`/ws`（`?p=通行證`）→ 千問即時語音；聽寫按音訊秒數、念稿按字數記花費，到每日上限斷線（4429），單一連線最長 2 小時（4408）
- `POST /ocr`（一頁圖 → 文字，qwen-vl-ocr）、`POST /ocr/sum`（逐頁文字 → 整份摘要、每頁一句、目錄，qwen-flash）→ 文字辨識；金鑰同 `DASHSCOPE_KEY`，花費算進同一個每日上限（`ocr.js`）

## Claude 連接器（MCP，`mcp.js`，12/22）
在 Claude App 寫好講義，直接送進平板。連接器網址：`https://qwen-relay.richardkuo8696.workers.dev/mcp`（登入方式 OAuth）。
- Claude 呼叫 `send_handout`（標題、科目、版型標記全文）→ D1 收件匣 `mcp_items` → 平板檔案頁 `android/web/inbox.js` 每 30 秒 `GET /inbox`，用「一鍵生成講義」的排版畫成筆記本 → `POST /inbox/ack`。每台裝置各收一次。
- 登入：`/mcp/authorize` → 網站 `mcp-connect.html`（要先登入 Note Things）按「允許」→ 一次性授權碼（PKCE）。只認 claude.ai／claude.com 的回呼網址。
- 看和操作 App（權限 `notes`，允許時一起要；只有 `handouts` 的舊連接會收到 403，要重新允許一次）：筆記只在裝置上，所以工具呼叫先排進 D1 `mcp_jobs`，開著的 App（`inbox.js`，連接後每 4 秒 `GET /inbox?v=2`）用 `/inbox/claim` 認領、做完 `POST /inbox/result`。伺服器最多等 45 秒，之後用 `get_result` 拿。平板優先，七天沒開才改找網頁版。沒做的 15 分鐘作廢，結果（可能含筆記圖片）超過一小時就清掉。沒有永久刪除：移除的頁另存一本放垃圾桶。
- 邊寫邊批改（12/25）：`view_current`、`wait_for_writing`（他停筆才回圖，最多等 75 秒）、`mark_page`（紅筆勾、叉、圈、底線、文字）、`clear_marks`。Claude 的筆跡 `style.ai=1`、文字框 `ai:true`，清除只認這兩個記號。Claude 不接受伺服器主動通知，所以要他先說「看我寫」，Claude 結束回覆後就不再看。
- 改頁面不用停在檔案頁（12/25）：開著的那本走 `__hnqEdit` 當場更新、可以復原、畫面不跳；沒開的在背景存檔。
- 逐頁搬移 `move_pages`（12/25）：跨筆記本時先把複本存進目的地、從存檔重讀核對（手寫、底圖、文字框），才移除原頁；中斷時原頁都還在。整本搬空就把原本那本丟進垃圾桶。
- 檔案進出（`mcp-files.js`，12/29）：自訂連接器不能直接收發檔案，所以走連結。匯出＝App 做好向量 PDF（`app/pdf-out.md`）分段 `POST /inbox/part`，給 `/mcp/dl/…` 下載連結；匯入＝網址（伺服器代抓，只准公開 https）、上傳連結 `/mcp/up/…`（網頁選檔或 PUT，只能用一次）、小檔 base64。連結有簽章、24 小時失效；匯入 20 MB、匯出 25 MB、每人留 100 MB。
- 整個 App 都能操作（`android/web/control.js`，12/29）：常用動作有專用工具，其他用 `view_screen`（文字列出畫面，可按的有編號）＋`tap_screen`、`type_text`、`drag_screen`、`scroll_screen`、`press_back`、`switch_screen`。永久刪除、清空、登出、付款、密碼欄在 App 端就擋掉（`BAN`、`FATAL`），只能使用者自己按。
- Claude 用 `write_on_page` 寫的筆跡是 `style.ai=2`（批改是 1），`clear_marks` 只清批改。加工具時照上架規則：每個有 `title`、`readOnlyHint` 或 `destructiveHint`，讀寫分開，說明只寫工具做什麼。
- 給 Claude 的權杖（`m1.` 開頭，1 小時，換發每次換新）只能用 `/mcp`，不能用 AI、檔案、用量。「登出所有裝置」或移出 `ALLOWED_EMAILS` 就失效。
- 上限：一份 60,000 字、每人每天 40 份、收件匣 60 份；內容 30 天後刪。不呼叫 AI。
- 選用變數 `NT_SITE`：網站網址（預設 https://note-things-tutor.pages.dev）。

## 網站
Cloudflare Pages 專案接同一個 repo（根目錄 `/`、沒有建置指令）。`functions/_middleware.js` 讓整個網站要先登入（HttpOnly cookie `nt_sess`，由網站的 `/auth/session` 發，向這台伺服器的 `/me?lite=1` 確認、快取 60 秒；伺服器暫時掛掉時 12 小時內驗過的照樣放行），沒登入只看得到 `login.html`。

## 12/20 資安實測後的修正（thread「全面審查 App 資安漏洞」）
- 通行密碼：每次嘗試先原子加一再比對（同 IP 一小時 8 次），全站上限 40→300 次（避免別人故意猜錯把你鎖在外面）。
- 網址 `?p=通行證` 只有 `/ws`、`/ping` 收。
- Google 帳號被拿出 `ALLOWED_EMAILS` 立刻失效。
- 串流沒收到 `message_stop`（中途斷線）時保留預扣額，不少記。
- 千問 `run-task` 只收 usage.js 價目表上的模型（含複製聲音）。
- 選用：全域每分鐘限制。在 wrangler.jsonc 加
  `"ratelimits": [{ "name": "RL", "namespace_id": "1001", "simple": { "limit": 150, "period": 60 } }]`
  就會以帳號為單位限制 Claude 請求（沒加就只有每台伺服器各自的 PER_MIN）。
