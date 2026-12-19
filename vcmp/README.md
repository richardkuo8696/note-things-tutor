# 語音對照版（12/19 Richard 通話要求）

正式主線（index.html，1.5 引擎）＋三段式語音（ElevenLabs Scribe 聽寫 → Claude → ElevenLabs 念稿，沿用 beta/bridge.js），
兩頁只差畫圖引擎，給他自己對照比較：

- `vk.html`：畫圖用 Kinema（跟正式版一樣；照 Beta 規則第一張 Haiku 畫、後面 Sonnet 畫）
- `vs.html`：畫圖用分鏡引擎即時 v3（`sbe/`＝engine-lab v3 web8 的 engine.html、sb.js、lib；Sonnet effort low 串流寫分鏡、第 0 格寫好就播、字疊字的格背景重寫）。畫面蓋在畫板上，旁白字幕關掉（老師用說的）。

兩頁上方都有秒數標籤：從你講完起算「開口」與「第一格上畫板」的秒數，點開看最近 8 回合。

重建：`python3 vcmp/build.py`（正式版 index.html 或 beta/bridge.js 更新後重跑）。分鏡引擎更新：把新的 engine.html、sb.js、lib 複製到 `sbe/`（engine.html 要保留 `nosub=1` 那段），試玩頁 index.html 複製成 `vcmp/sb-demo-src.html`（提示詞從這裡抽），再重跑。

金鑰（localStorage，跟正式版、Beta 同網域共用）：`ntut_claude_key`（Anthropic）、`tri_el_key`（ElevenLabs）。這兩頁不需要 Gemini 金鑰。

## 語音實驗版 vlab.html（12/19 Richard：先做獨立語音測試頁，他確認沒問題才合併正式版）
畫圖同 vk.html（Kinema），語音多了這些（都在 beta/bridge.js，只在 `window.__vlab` 的頁面開，設定面板最下面可逐項關）：
- 一開口就停（vc_barge）：本機音量偵測，老師出聲時以殘餘回音為底、超過 3 倍累積 0.25 秒就停；1.5 秒內沒聽到字（你還在出聲最多等 4 秒）就請老師從停的地方接著講。停下後只擋「整句都在老師最後 120 字裡」的回音。
- 搶先回答（vlab_spec）：本機 0.25 秒沒聲音＋聽寫 0.3 秒沒變，就先用目前的字開始想與合成，聲音先收著；committed 字一樣才放出來，不一樣就作廢、對話紀錄退回。2.5 秒沒確認就直接開口。
- 專有名詞提示（vlab_kt、vlab_kt_user）：每回合講完 Haiku 抽 30 個詞，加上自己填的，有變就在安靜時重連 Scribe 帶 keyterms。
- 念稿：預設不轉簡體（vlab_simp）、LaTeX 指令先換成念得出來的字、念法字典 vlab_alias（「詞=念法」）。
- 聽寫模型可選 Scribe v3 Live（vlab_stt_model）。秒數標籤多顯示「聽到：」最新聽寫。
