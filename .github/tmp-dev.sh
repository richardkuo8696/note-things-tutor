set -x; mkdir -p shots; P=tw.richard.notes
APK=$(find android -name '*debug*.apk' | head -1); adb install -r -g $APK
adb shell am start -W -n $P/.MainActivity; sleep 35
PID=$(adb shell pidof $P | tr -d '\r'); adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
pip install -q websocket-client requests
python3 .github/tmp-dev.py 2>&1 | tee shots/log.txt
adb shell ls -lR '/sdcard/Documents' | tee shots/ls.txt
adb pull "/sdcard/Documents/Note Things" shots/ || true
adb logcat -d | grep -iE "documentsui|NTFolder|AndroidRuntime|ActivityTaskManager: START" | tail -60 > shots/logcat.txt
