# 回音消除測試版（外放上課不會被自己的聲音打斷）

獨立測試 App：`tw.richard.notes.aec`（名稱「Note Things 回音測試」），和正式版 `tw.richard.notes` 並存。
只有 GitHub Actions「AEC test APK」（`.github/workflows/aec-apk.yml`）會用到這個資料夾；正式版流程、main、網頁檔都不受影響。

## 做法
- App 外殼自己收音（AudioRecord，VOICE_RECOGNITION，16 kHz），維持 MODE_NORMAL → 老師聲音走媒體音量。
- `native/ntaec.cc`：WebRTC AEC3（webrtc-audio-processing 1.3）。參考訊號＝網頁真正送去喇叭的聲音，依「播出時間」寫進時間軸，麥克風每格依「收音時間」取對應那段（參考領先 50 ms，剩下交給 AEC3 自己估延遲，可涵蓋約 0–600 ms）。
- `android/Dtln.java`：DTLN-aec 128（MIT）神經網路，吃 AEC3「線性」輸出＋對齊後的參考，清殘留回音、保留學生聲音。
- AEC3 收斂前（老師講話的前約 3 秒）輸出 AEC3 完整結果；收斂滿 1 秒後 200 ms 淡入「線性→DTLN」。
- 最後 AGC2 自動增益，交給網頁。
- `android/aec-shim.js`：App 在每個頁面（含 iframe）載入前注入。換掉 getUserMedia；把所有接到喇叭的聲音節點多接一條「參考」回傳外殼。網頁的人聲偵測、千問聽寫、老師 AI 都不改。
- 畫面上不顯示任何狀態，也不能換模式（12/29 Richard 決定）：一律用「完整」。出錯原因寫在 logcat（NTAec）。

## 電腦模擬（`sim/`）
`scene.py` 產生外放場景（老師＝複製聲音、學生＝他本人的錄音、房間迴響、小喇叭失真），`evalaec.py` 用 App 同一個 Silero VAD 評分：
誤觸發（只有回音時 VAD 連續 ≥200 ms 的次數）、插話偵測率與延遲、ERLE、每格運算時間。`build.sh` 編電腦版 `aecsim`。

## 12/22 實機回報後的修正
- 平板喇叭有動態音效＋失真時，AEC3 線性段只消約 6 dB，達不到原本 12 dB 的切換門檻，會停在「完整輸出」把學生聲音一起壓掉（要用叫的），切過去後 DTLN-128 又漏音（自己打斷自己）。
- 改成：老師出聲滿 3 秒＋1 秒後固定切到神經網路；神經網路換 DTLN-256，平均每跳超過 5 ms 自動換回 128。
- 模擬（含網頁 Gate＋Silero，27 組：3 場景 × 3 種音效強度 × 學生 -50／-44／-36 dB）：插話停下 50/63、60/63、63/63；自己打斷自己 0–2 次/分。

## APK 瘦身（12/25）

手機版從 51 MB 降到約 25 MB，功能不變：

- DTLN 模型用 `pack_models.py` 存成 `.ntq`（權重 int8、每列一個比例），`Dtln.java` 載入時還原成原本的 tflite，運算和以前一樣是 float32。27 個模擬場景：插話 172/189（原本 173/189），自己打斷自己每分鐘 0～2 次，沒有變差。
- `classes.dex` 改成壓縮存放。
- `prune_assets.py` 拿掉手機頁面沒有用到的平板程式（`mixa/v/learn*`、`notes*`）。

## 大音量漏回音（12/25）

- 根因：AGC2 在老師出聲時把清剩的回音（約 −56 dBFS）當成很小聲的人放大約 20 dB，超過網頁 Gate（−44 dBFS）又像人聲。同一條鏈拿掉增益，自己打斷自己從 92 次降到 11 次（66 個 60 秒情境）。
- 修法：老師出聲時凍結 AGC，改固定 +6 dB；麥克風爆音時 −6 dB。模擬：92 → 10 次；插話 一般音量 172/180 → 155/180、小聲 57/80 → 38/80。
- 試過沒有比較好的：殘留比例閘門（神經／線性能量比）、依殘留音量自動調增益、只用 AEC3 完整輸出（插話幾乎全被壓掉）。
- 新模式「手機內建」：VOICE_COMMUNICATION＋廠商 AEC，只用來在真機上比較。
- 情境與評分：`sim/loud/`（gen.py 產生、clip.py 是採用的設定、sum.py 彙整）。

## 平板 APK 瘦身（12/26，5003）
`pack_web.py` 把重複的內建網頁檔切成片段、只留一份（xz），App 由 `WebPack.java` 照 `pk/index.txt` 接回原檔；打包時會逐 byte 驗證。只影響 APK 內建的那一份：連網自動更新下載的網頁（`WebUpdate`）照舊放在 App 資料夾、優先使用。
