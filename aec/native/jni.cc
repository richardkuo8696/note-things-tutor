// Java 介面：tw.richard.notes.NTAec 的 native 方法
#include <jni.h>
#include <cstring>
#include "ntaec.h"

using ntaec::Engine;
using ntaec::Options;

static Engine* E(jlong h) { return reinterpret_cast<Engine*>(h); }

extern "C" {

JNIEXPORT jlong JNICALL Java_tw_richard_notes_NTAec_nCreate(JNIEnv*, jclass, jint lead, jint transparent) {
  Options o;
  o.ns = false;   // 降噪交給後面的神經網路
  o.agc = false;  // 自動增益在最後一關另外做（線性輸出沒經過 APM 的增益）
  o.lead_samples = lead;
  o.transparent = transparent;
  return reinterpret_cast<jlong>(new Engine(o));
}

JNIEXPORT void JNICALL Java_tw_richard_notes_NTAec_nDestroy(JNIEnv*, jclass, jlong h) { delete E(h); }

JNIEXPORT void JNICALL Java_tw_richard_notes_NTAec_nPushRef(JNIEnv* env, jclass, jlong h, jlong idx, jshortArray a, jint n) {
  if (n <= 0) return;
  jshort* p = env->GetShortArrayElements(a, nullptr);
  float buf[4096];
  int done = 0;
  while (done < n) {
    int k = n - done > 4096 ? 4096 : n - done;
    for (int i = 0; i < k; i++) buf[i] = p[done + i] / 32768.f;
    E(h)->PushRef(idx + done, buf, k);
    done += k;
  }
  env->ReleaseShortArrayElements(a, p, JNI_ABORT);
}

JNIEXPORT void JNICALL Java_tw_richard_notes_NTAec_nPushSilence(JNIEnv*, jclass, jlong h, jlong idx, jint n) { E(h)->PushSilence(idx, n); }

JNIEXPORT jlong JNICALL Java_tw_richard_notes_NTAec_nKnown(JNIEnv*, jclass, jlong h) { return E(h)->RefKnownUntil(); }

// in：160 點麥克風；out：AEC3 完整輸出；lin：線性輸出（給神經網路）；refal：對齊到真正回音延遲的參考（給神經網路）
JNIEXPORT void JNICALL Java_tw_richard_notes_NTAec_nProcess(JNIEnv* env, jclass, jlong h, jlong cap, jshortArray in, jshortArray out,
                                                             jfloatArray lin, jfloatArray refal) {
  int16_t i16[ntaec::kFrame], o16[ntaec::kFrame];
  float l[ntaec::kFrame], r[ntaec::kFrame];
  env->GetShortArrayRegion(in, 0, ntaec::kFrame, i16);
  E(h)->Process(cap, i16, o16, nullptr, l);
  E(h)->AlignedRef(cap, r, ntaec::kFrame);
  env->SetShortArrayRegion(out, 0, ntaec::kFrame, o16);
  env->SetFloatArrayRegion(lin, 0, ntaec::kFrame, l);
  env->SetFloatArrayRegion(refal, 0, ntaec::kFrame, r);
}

// [delay_ms, erle, lin_erle, last_ms, avg_ms, max_ms, frames, ref_missing, using_linear]
JNIEXPORT jfloatArray JNICALL Java_tw_richard_notes_NTAec_nStats(JNIEnv* env, jclass, jlong h) {
  auto s = E(h)->GetStats();
  float v[9] = {(float)s.delay_ms, (float)s.erle, s.lin_erle, s.last_ms, s.avg_ms, s.max_ms, (float)s.frames, (float)s.ref_missing, s.using_linear ? 1.f : 0.f};
  jfloatArray a = env->NewFloatArray(9);
  env->SetFloatArrayRegion(a, 0, 9, v);
  return a;
}

JNIEXPORT void JNICALL Java_tw_richard_notes_NTAec_nReset(JNIEnv*, jclass, jlong h) { E(h)->Reset(); }

// 最後一關的自動增益（WebRTC AGC2 數位）：原本網頁收音有開 autoGainControl，維持一樣的音量感
JNIEXPORT jlong JNICALL Java_tw_richard_notes_NTAec_nAgcCreate(JNIEnv*, jclass) { return reinterpret_cast<jlong>(new ntaec::Agc()); }
JNIEXPORT void JNICALL Java_tw_richard_notes_NTAec_nAgcDestroy(JNIEnv*, jclass, jlong h) { delete reinterpret_cast<ntaec::Agc*>(h); }
JNIEXPORT void JNICALL Java_tw_richard_notes_NTAec_nAgc(JNIEnv* env, jclass, jlong h, jshortArray a) {
  int16_t x[ntaec::kFrame];
  env->GetShortArrayRegion(a, 0, ntaec::kFrame, x);
  reinterpret_cast<ntaec::Agc*>(h)->Process(x);
  env->SetShortArrayRegion(a, 0, ntaec::kFrame, x);
}
}
