# 千問語音中轉站（Cloudflare Worker）

千問即時聽寫和念稿的 WebSocket 只接受把金鑰放在連線標頭裡，但瀏覽器加不了標頭，所以中間要放一個中轉站。中轉站跑在你自己的 Cloudflare 帳號上（免費方案就夠用）。金鑰只存在 Cloudflare，不會出現在網頁或 GitHub 上。

## 部署（大約 10 分鐘）
1. 打開 https://dash.cloudflare.com 註冊或登入。
2. 左邊選 **Workers & Pages** → **Create** → **Start with Hello World**（或 Create Worker），名字取 `qwen-relay` → **Deploy**。
3. 按 **Edit code**，把編輯器裡的內容全部刪掉，貼上這個資料夾的 `worker.js` 全文 → 右上 **Deploy**。
4. 回到這個 Worker → **Settings** → **Variables and Secrets** → **Add**，新增下面兩個，類型都選 **Secret**：
   - `DASHSCOPE_KEY`：百煉（國際站）的 API Key
   - `ACCESS_PASS`：自己想一組通行密碼（隨便一串英數字，別人不知道就好）
   加完按 **Deploy**。
5. Worker 首頁會顯示網址，長得像 `https://qwen-relay.你的帳號.workers.dev`。

## 在 MIX A 填設定
打開 mixa.html → 左下角的 Beta 標籤 → 設定：
- 聽寫選「千問」、念稿服務選「千問」（MIX A 預設就是這兩個）。
- 填入**中轉站網址**和**通行密碼**，然後按「測試中轉站」。看到「中轉站和金鑰都正常」就可以了。
- 聲音代號和念稿模型已經預設好你複製的聲音（flash 版）。如果要換成 plus 版，兩個欄位都要一起換，因為代號綁定模型。
- 如果破音，就把音量調低。

如果測試顯示「金鑰不對或沒有權限」，請到 Worker 的 Variables 加一個 `WORKSPACE_ID`（百煉業務空間 ID），改走新加坡專屬網址。

## 費用與安全
- Cloudflare 免費方案每天有 10 萬次請求。一次上課只會開幾條連線，用不完。
- 不知道通行密碼的人連不上，也就用不到你的千問額度。如果要換密碼，到 Cloudflare 改 `ACCESS_PASS`，網頁設定也改成一樣的。
