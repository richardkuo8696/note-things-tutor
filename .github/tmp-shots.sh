A=$1; mkdir -p shots; P=tw.richard.notes
s(){ adb exec-out screencap -p > shots/$A-$1.png; adb shell dumpsys window | grep -E "mCurrentFocus|InsetsSource id.*(statusBars|navigationBars|ime)" | head -8 > shots/$A-$1.txt; }
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell settings put secure show_ime_with_hard_keyboard 1
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $P/.MainActivity; sleep 50; s 1first
adb shell input tap 1280 1175; sleep 3; s 2pass
adb shell input tap 1280 1000; sleep 5; s 3kb
adb shell input keyevent BACK; sleep 3; s 4kbgone
adb shell cmd window user-rotation lock 1 || adb shell wm user-rotation lock 1; adb shell wm set-user-rotation lock 1; sleep 8; s 5port
echo ok > shots/$A-log.txt
true
