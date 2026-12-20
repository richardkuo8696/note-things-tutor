#!/bin/sh
# 電腦上編譯模擬程式（先用 meson 編好 webrtc-audio-processing 1.3 到 /tmp/wap）
W=/tmp/src/webrtc-audio-processing-1.3
PC=/tmp/wap/lib/x86_64-linux-gnu/pkgconfig
cd "$(dirname "$0")"
g++ -O2 -std=c++17 aecsim.cc ../native/ntaec.cc $(PKG_CONFIG_PATH=$PC pkg-config --cflags webrtc-audio-processing-1) \
  -I$W/webrtc -DWEBRTC_APM_DEBUG_DUMP=0 -I$W/subprojects/abseil-cpp-20230125.1 -o /tmp/sim/aecsim \
  $(PKG_CONFIG_PATH=$PC pkg-config --libs webrtc-audio-processing-1) $W/build/subprojects/abseil-cpp-20230125.1/*.a /tmp/wap/lib/x86_64-linux-gnu/libwebrtc-audio-coding-1.a
