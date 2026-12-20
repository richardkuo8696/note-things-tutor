// Note Things 回音消除核心（測試版）：WebRTC AEC3（線性＋非線性）＋時間軸對齊的參考訊號。
// 全部 16 kHz 單聲道、每格 10 ms（160 點）。時間軸單位＝16 kHz 取樣點（1 ms = 16 點），
// 原點由呼叫端決定（Android 用 System.nanoTime）。參考訊號＝網頁真正送去喇叭的那段聲音，
// 依「實際播出時間」寫進時間軸；麥克風每格依「實際收音時間」取對應的參考，所以 JS 卡頓、
// 參考一次來一大包都不會錯位。剩下的小誤差交給 AEC3 自己的延遲估計（可涵蓋約 0–600 ms）。
#pragma once
#include <cstdint>
#include <memory>
#include <mutex>
#include <vector>

namespace ntaec {

constexpr int kRate = 16000;
constexpr int kFrame = 160;  // 10 ms

struct Options {
  bool aec = true;        // AEC3
  bool ns = true;         // WebRTC 降噪（中等）
  int ns_level = 1;       // 0 低 1 中 2 高 3 很高
  bool agc = true;        // AGC2 數位自動增益（原本網頁 getUserMedia 也開 autoGainControl）
  bool hpf = true;        // 高通（去掉風切、桌面震動）
  int lead_samples = 1600; // 參考領先麥克風 100 ms（AEC3 需要參考比回音早到）
  int transparent = 0;    // 雙講透明度：0 原廠、1 學生為主時少壓、2 更少壓（後面有神經網路收尾）
};

struct Stats {
  int delay_ms = -1;      // AEC3 估到的回音延遲
  double erl = 0, erle = 0;
  float last_ms = 0;      // 上一格處理時間
  float avg_ms = 0;
  float max_ms = 0;
  int64_t frames = 0;
  int64_t ref_missing = 0;  // 處理時參考還沒到的格數
  float lin_erle = 0;         // 線性濾波器壓了幾 dB
  bool using_linear = false;  // 神經網路目前接的是線性輸出（已收斂）
};

class Engine {
 public:
  explicit Engine(const Options& o);
  ~Engine();
  // 參考：播出時間軸位置 idx 起的 n 點（float，-1..1）
  void PushRef(int64_t idx, const float* x, int n);
  // 參考確定是靜音（網頁送「這段沒聲音」）：只推進已知範圍
  void PushSilence(int64_t idx, int n);
  // 目前時間軸上參考已知到哪裡（不含）
  int64_t RefKnownUntil();
  // 處理一格麥克風：cap_idx＝這格第一點的收音時間軸位置。ref_out（可為 nullptr）拿到 AEC3 用的那格參考。
  // lin_out（可為 nullptr）：AEC3 線性濾波器的輸出（還沒做非線性壓制，學生聲音保留最多），給神經網路接手
  void Process(int64_t cap_idx, const int16_t* in, int16_t* out, float* ref_out, float* lin_out = nullptr);
  // 取對齊到真正回音延遲的參考（給後面的神經網路用）：cap_idx 這格回音對應的參考
  void AlignedRef(int64_t cap_idx, float* out, int n);
  void SetOptions(const Options& o);
  Stats GetStats();
  void Reset();

 private:
  struct Impl;
  std::unique_ptr<Impl> p_;
};

// 只做 AGC2 數位自動增益的小處理器（160 點原地處理）
class Agc {
 public:
  Agc();
  ~Agc();
  void Process(int16_t* x);
 private:
  struct Impl;
  std::unique_ptr<Impl> p_;
};

}  // namespace ntaec
