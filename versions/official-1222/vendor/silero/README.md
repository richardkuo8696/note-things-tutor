# 人聲偵測（MIX A 麥克風，12/20）
- silero_vad_v5.onnx：Silero VAD v5（MIT，https://github.com/snakers4/silero-vad），取自 npm @ricky0123/vad-web 0.0.31（ISC）。
- ort.wasm.min.js、ort-wasm-simd-threaded.mjs、ort-wasm-simd-threaded.wasm：onnxruntime-web 1.31.1（MIT，Microsoft）。
- 由 beta/bridge.js 的 SV 在背景執行緒（Worker）載入；檔案用 fetch 讀進來再轉成 blob，App（appassets）也能用。
