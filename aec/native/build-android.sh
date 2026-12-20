#!/bin/bash
# 在 GitHub Actions（ubuntu-latest，內建 Android NDK）把 AEC3＋JNI 編成 libntaec.so（arm64-v8a）。
# 用法：build-android.sh <輸出 jniLibs 目錄>
set -euo pipefail
OUT=$(realpath -m "$1")
HERE=$(cd "$(dirname "$0")" && pwd)
NDK=${ANDROID_NDK_LATEST_HOME:-${ANDROID_NDK_HOME:-}}
[ -d "$NDK" ] || { echo "找不到 NDK"; exit 1; }
TC=$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin
API=26
W=/tmp/wap-src/webrtc-audio-processing-1.3
mkdir -p /tmp/wap-src && cd /tmp/wap-src
if [ ! -d "$W" ]; then
  # 官方 freedesktop 原始碼包（Ubuntu 套件庫的同一份 orig.tar.gz）
  curl -fsSL -o wap.tgz http://archive.ubuntu.com/ubuntu/pool/main/w/webrtc-audio-processing/webrtc-audio-processing_1.3.orig.tar.gz
  echo "95552fc17faa0202133707bbb3727e8c2cf64d4266fe31bfdb2298d769c1db75  wap.tgz" | sha256sum -c -
  tar xzf wap.tgz
  # wrapdb 的補丁改從 GitHub 鏡像抓
  sed -i 's#^patch_url = .*#patch_url = https://github.com/mesonbuild/wrapdb/releases/download/abseil-cpp_20230125.1-4/abseil-cpp_20230125.1-4_patch.zip#' $W/subprojects/abseil-cpp.wrap
fi
cat > /tmp/wap-src/android-arm64.txt <<EOT
[binaries]
c = '$TC/aarch64-linux-android$API-clang'
cpp = '$TC/aarch64-linux-android$API-clang++'
ar = '$TC/llvm-ar'
strip = '$TC/llvm-strip'
[host_machine]
system = 'android'
cpu_family = 'aarch64'
cpu = 'armv8-a'
endian = 'little'
[built-in options]
c_args = ['-fPIC', '-O2']
cpp_args = ['-fPIC', '-O2']
EOT
cd $W
rm -rf build-a64
meson setup build-a64 --cross-file /tmp/wap-src/android-arm64.txt -Ddefault_library=static --buildtype=release
ninja -C build-a64
ABSL=$W/subprojects/abseil-cpp-20230125.1
mkdir -p "$OUT/arm64-v8a"
$TC/aarch64-linux-android$API-clang++ -shared -fPIC -O2 -std=c++17 -static-libstdc++ \
  -DWEBRTC_POSIX -DWEBRTC_LINUX -DWEBRTC_ANDROID -DWEBRTC_APM_DEBUG_DUMP=0 -DWEBRTC_LIBRARY_IMPL \
  -I$W/webrtc -I$W -I$ABSL \
  "$HERE/ntaec.cc" "$HERE/jni.cc" \
  -Wl,--start-group $W/build-a64/webrtc/modules/audio_processing/libwebrtc-audio-processing-1.a \
  $(find $W/build-a64 -name 'libwebrtc-audio-coding-1.a') $(find $W/build-a64/subprojects -name 'libabsl_*.a') -Wl,--end-group \
  -llog -Wl,-z,max-page-size=16384 -Wl,--gc-sections -s \
  -o "$OUT/arm64-v8a/libntaec.so"
ls -la "$OUT/arm64-v8a/"
