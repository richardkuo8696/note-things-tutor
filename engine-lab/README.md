# 分鏡引擎 v2「即時版」真 Sonnet 實測包

實驗用，不影響正式版。`web/` 就是試玩網頁 v2（https://claude.ai/artifact/LvmpSMfWrKKYt7B6KVSUHH）的原始檔，一字不改；
`run-v2.js` 用真瀏覽器、真時鐘跑同一個網頁，只把 claude.ai 的 sample 換成直接呼叫 API。

## 流程（跟網頁一樣）
- 第 1 段：Sonnet 5.5 effort low 串流，第一格寫完就開始播（先出 2～3 段計畫）；背景 effort low 看圖檢查，只換還沒播的格。
- 第 2、3 段：前一段播放時，背景 effort high 寫＋effort medium 看圖檢查一次；前一段播完時準備好就無縫接上，沒好就記等了幾秒。

## 需要
- Node.js 18 以上、網路能連 api.anthropic.com
- 金鑰只放環境變數 `ANTHROPIC_API_KEY`，程式不會寫進任何檔案

## 執行（Windows PowerShell）
```powershell
cd engine-lab
npm install
npx playwright install chromium
$env:ANTHROPIC_API_KEY = "金鑰"
node run-v2.js questions-n201.json          # 16 題全跑，每題約 3～4 分鐘（真時鐘播放）
node run-v2.js questions-n201.json n201 n202 # 只跑某幾題
node judge.js                               # 每題每段評一次過（評審預設 claude-opus-5-5）
```
若連線逾時（Node 的 fetch 走 IPv6 連不上）：先設 `$env:NODE_OPTIONS="--dns-result-order=ipv4first"` 再跑。

macOS／Linux：`export ANTHROPIC_API_KEY=...`，其餘相同。想看畫面：設 `HEADED=1`。

## 輸出（out-v2/）
- `<題號>/result.json`：第一格秒數、每段接上情形（無縫接上／等了 X 秒）、學生實際看到的每格（截圖檔名、旁白、第幾秒）、每次模型呼叫的秒數與花費、網頁錯誤
- `<題號>/s<段>_f<格>.jpg`：每格快播完時的畫面（就是學生看到的，第 1 段含背景修正後換上的格）
- `<題號>/log.txt`：網頁上的紀錄
- `summary.json`：全部題目摘要；`judge.json`：每段 PASS／FAIL、1–5 分、沒過的原因

## 量什麼
- 第一格出現秒數（中位、最慢）
- 第 2、3 段是否無縫接上；沒接上等了幾秒
- 每段一次過率（RUBRIC.md 五項全過才算），整堂課全部段都過的題數
- 每題花費（Sonnet 5.5：輸入 $2、輸出 $10／百萬 token）

## 題目
`questions-n201.json`：n201–n216，引擎與提示詞都沒看過的新題（含日常、冷門）。一次過只算這種新題；跑過就退休，下一批從 n217 起。
