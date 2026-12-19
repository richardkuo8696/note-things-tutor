# MIX A 第一版（mixa-v1，2026-12-19 定版）

Richard 12/19 22:47（台灣時間）說：「這次內容我非常滿意，而且非常的喜歡」，要求把這版標成重要版本。

- 固定網址：https://richardkuo8696.github.io/note-things-tutor/mixa-v1.html
- git tag：`mixa-v1`（main `bb36803`，PR 193 合併後）
- 之後的改動都做在 `mixa.html`（測試頁），**不准改 `mixa-v1.html`、`mixa-v1/` 裡的任何檔案**。這版還用到 `sbe/lib/`（KaTeX、mermaid、ELK 等第三方函式庫）：那裡只能新增檔案，不可改既有檔案。
- 設定（金鑰、中轉站網址、通行密碼、聲音）跟 `mixa.html` 共用同一份 localStorage，打開就能用。

## 這版包含什麼

### 畫圖：MIX A 引擎（PR 188、189）
- 骨架是分鏡引擎（`sbe/`）：Sonnet 5.5 effort low 串流寫分鏡 JSON，第 0 格寫好就播，後面的格邊寫邊接。
- Kinema 元件當作分鏡裡的一種面板 `kin`：依科目與要求挑最多 3 個專業學科包（電路、電子、物理、數位邏輯、微積分……），只把這幾包的元件清單放進提示詞；`kin` 面板一串流出來就平行叫 Haiku 5.5 寫 Kinema 場景，`K.validate` 沒過就重寫一次，失敗就顯示文字。第 0 格不放 kin，所以第一格跟純分鏡一樣快。
- 一律大頁面：畫面蓋滿整個畫板，舞台長寬比跟畫板一樣；深度模式「精細版」也走 MIX A。
- 電路：運放 `ladder`（RC 相移振盪器）、網表的運放 U 與電晶體 Q。
- 上屏前每塊面板做重疊檢查，有疊就引擎重畫；還疊就背景請 Sonnet 重寫那格（不擋播放）。
- 快取：MIX A 用的 js 一律是內容雜湊檔名（`mixa-v1/v/`），不會拿到舊檔。

### 語音：靈敏語音（PR 190）
- vlab 那套：一開口 0.25 秒老師就停、搶先回答、專有名詞提示、不轉簡、念法修正、即時顯示聽到的字。

### 語音與畫面同步（PR 191）
- 一個作者：分鏡每格的 `say` 就是老師念的話（`window.__mixHub` 接進念稿）。
- 一個時鐘：念到某格第一個字的那一刻才換到那格（ElevenLabs 用逐字時間；千問用語速估算，每回合自動校正 `qw_rate`）。
- 學生的第一段不先叫 Haiku 規劃；同步時不自動補圖；一回合最多兩段分鏡；插話時畫面停在那格。

### 千問聽寫＋他的複製聲音念稿（PR 192、193）
- 聽寫 `qwen-audio-3.1-asr-flash-streaming`、念稿 `qwen-audio-3.1-tts-flash`＋複製聲音（預設 flash 版 richard-bb12…），百煉國際站新加坡區。
- 經 Cloudflare Worker 中轉站 https://qwen-relay.richardkuo8696.workers.dev（原始碼 `qwen-relay/`，金鑰與通行密碼是 Cloudflare 秘密變數）。網址已預設，新瀏覽器只要填一次通行密碼。
- 念稿音量預設 40（避免破音）；ElevenLabs 仍可在設定切回。
- 12/19 實測：中轉站連千問約 0.6 秒；試聽按下到開口約 2.1 秒（冷連線）。

## 模型
- 老師（對話、念的話）：Sonnet 5.5（三段式語音的大腦）。
- 分鏡：Sonnet 5.5 effort low 串流。
- kin 元件：Haiku 5.5 effort low。

## 已知問題（定版當下）
- 有時老師講到一半停住，要問「你卡住了嗎」才繼續（之後在 mixa.html 修）。
- 每小時花費未實測。
