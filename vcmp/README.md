# 語音對照版（12/19 Richard 通話要求）

正式主線（index.html，1.5 引擎）＋三段式語音（ElevenLabs Scribe 聽寫 → Claude → ElevenLabs 念稿，沿用 beta/bridge.js），
兩頁只差畫圖引擎，給他自己對照比較：

- `vk.html`：畫圖用 Kinema（跟正式版一樣；照 Beta 規則第一張 Haiku 畫、後面 Sonnet 畫）
- `vs.html`：畫圖用分鏡引擎即時 v3（`sbe/`＝engine-lab v3 web8 的 engine.html、sb.js、lib；Sonnet effort low 串流寫分鏡、第 0 格寫好就播、字疊字的格背景重寫）。畫面蓋在畫板上，旁白字幕關掉（老師用說的）。

兩頁上方都有秒數標籤：從你講完起算「開口」與「第一格上畫板」的秒數，點開看最近 8 回合。

重建：`python3 vcmp/build.py`（正式版 index.html 或 beta/bridge.js 更新後重跑）。分鏡引擎更新：把新的 engine.html、sb.js、lib 複製到 `sbe/`（engine.html 要保留 `nosub=1` 那段），試玩頁 index.html 複製成 `vcmp/sb-demo-src.html`（提示詞從這裡抽），再重跑。

金鑰（localStorage，跟正式版、Beta 同網域共用）：`ntut_claude_key`（Anthropic）、`tri_el_key`（ElevenLabs）。這兩頁不需要 Gemini 金鑰。
