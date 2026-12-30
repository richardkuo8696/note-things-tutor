#!/bin/bash
# 把正式版網頁（app.html：MIX A＋筆記）收進 ios/Web/，步驟和 .github/workflows/notes-apk.yml 的「Bundle web files」相同。
# 只讀 Android 那邊的打包腳本，不改它。用法（任何位置）：bash ios/bundle.sh
set -euo pipefail
cd "$(dirname "$0")/.."
python3 android/bundle.py
python3 v5/build.py
python3 app/build.py
W=ios/Web
rm -rf "$W"
S=android/app/src/main/assets/mixa/shelf   # 教案庫（android/bundle.py 挑好的）
mkdir -p "$W/mixa/v" "$W/sbe" "$W/vendor/silero"
cp app.html app-learn.html app-notes.html login.html icon-192.png "$W/"
cp mixa/engine.html "$W/mixa/"
cp mixa/v/*.js "$W/mixa/v/"
cp -r "$S" "$W/mixa/"
for d in people press fonts; do cp -r "mixa/$d" "$W/mixa/"; done   # 人像、舊照片、毛筆字
cp -r sbe/lib "$W/sbe/"
cp vendor/three.min.js "$W/vendor/"
cp vendor/silero/* "$W/vendor/silero/"
echo "{\"t\": $(git log -1 --format=%ct)}" > "$W/webver.json"   # 網頁版本＝commit 時間，自動更新用它比新舊
du -sh "$W"
