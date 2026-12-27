A=$1; mkdir -p shots; P=tw.richard.notes
s(){ adb exec-out screencap -p > shots/$A-$1.png; adb shell dumpsys window | grep -E "mCurrentFocus|InsetsSource.*(statusBars|navigationBars|ime)" | head -8 > shots/$A-$1.txt; }
adb logcat -c; adb shell wm size > shots/$A-size.txt; adb shell wm density >> shots/$A-size.txt
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 0
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $P/.MainActivity; sleep 60; s 1first
W=$(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1); X=${W%x*}; Y=${W#*x}; [ $X -lt $Y ] && { t=$X; X=$Y; Y=$t; }
adb shell input keyevent BACK; sleep 3; s 2back
adb shell input tap 60 $((Y-40)); sleep 5; s 3skip
adb shell input swipe $((X/2)) 1 $((X/2)) $((Y/2)) 200; sleep 1; s 4bars; sleep 6; s 5after
adb shell input keyevent HOME; sleep 2; adb shell am start -n $P/.MainActivity; sleep 5; s 6resume
adb shell settings put system user_rotation 1; sleep 8; s 7rot
adb shell settings put system user_rotation 0; sleep 6
adb shell cmd overlay enable com.android.internal.display.cutout.emulation.tall; sleep 15; s 8cut
adb logcat -d | grep -E "AndroidRuntime|chromium.*(ERROR|Uncaught)" | head -40 > shots/$A-log.txt
true
