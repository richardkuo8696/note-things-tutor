# 用自己的 API 金鑰試玩分鏡引擎

需要 Node 18 以上。金鑰只放在環境變數，網頁拿不到，也不會寫進檔案。

```powershell
cd engine-lab\play
$env:ANTHROPIC_API_KEY="你的金鑰"
node serve.js sb-accurate     # 正確率最高的慢版（寫分鏡→看圖檢查→重畫，約 70 秒一題）
# 或
node serve.js sb-live         # 最新即時版 v3（第一格約 1.5 秒，重疊偵測＋問題格背景重畫）
```

然後用瀏覽器開 http://localhost:8800 。每次呼叫模型的秒數與費用會印在終端機。

- 換埠號：`$env:PORT="8801"`
- 連線卡住時可試：`$env:NODE_OPTIONS="--dns-result-order=ipv4first"`
