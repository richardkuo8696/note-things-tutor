#include "ntaec.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstring>
#include <array>

#include "api/audio/echo_canceller3_config.h"
#include "api/audio/echo_control.h"
#include "modules/audio_processing/aec3/echo_canceller3.h"
#include "modules/audio_processing/include/audio_processing.h"

namespace ntaec {

namespace {
constexpr int64_t kRing = kRate * 8;  // 8 秒參考歷史
inline int16_t ToS16(float v) {
  v = std::max(-1.f, std::min(1.f, v));
  return static_cast<int16_t>(std::lrintf(v * 32767.f));
}
// 自己建 AEC3：1.3 版內建的建法沒把「輸出線性結果」傳進 AEC3（會當掉），也沒辦法調參數
class Aec3Factory : public webrtc::EchoControlFactory {
 public:
  explicit Aec3Factory(const webrtc::EchoCanceller3Config& c) : c_(c) {}
  std::unique_ptr<webrtc::EchoControl> Create(int sr, int nr, int nc) override {
    return std::make_unique<webrtc::EchoCanceller3>(c_, sr, nr, nc);
  }
 private:
  webrtc::EchoCanceller3Config c_;
};

webrtc::EchoCanceller3Config MakeConfig(const Options& o) {
  webrtc::EchoCanceller3Config c;
  c.filter.export_linear_aec_output = true;
  if (o.transparent >= 1) {
    // 雙講（學生在老師講話時開口）時盡量保留學生聲音：殘留回音交給後面的神經網路清
    c.suppressor.dominant_nearend_detection.enr_threshold = .1f;
    c.suppressor.dominant_nearend_detection.snr_threshold = 20.f;
    c.suppressor.dominant_nearend_detection.hold_duration = 60;
    c.suppressor.dominant_nearend_detection.trigger_threshold = 6;
    c.suppressor.dominant_nearend_detection.use_during_initial_phase = true;
  }
  if (o.transparent >= 2) {
    c.suppressor.nearend_tuning.mask_lf.enr_transparent = 1.f;
    c.suppressor.nearend_tuning.mask_lf.enr_suppress = 1.5f;
    c.suppressor.nearend_tuning.mask_hf.enr_transparent = 1.f;
    c.suppressor.nearend_tuning.mask_hf.enr_suppress = 1.5f;
    c.suppressor.normal_tuning.mask_lf.enr_transparent = .5f;
    c.suppressor.normal_tuning.mask_lf.enr_suppress = 1.f;
  }
  return c;
}
}  // namespace

struct Engine::Impl {
  Options opt;
  rtc::scoped_refptr<webrtc::AudioProcessing> apm;
  std::mutex mu;  // 保護參考時間軸
  std::vector<float> ring = std::vector<float>(kRing, 0.f);
  int64_t known = -1;  // 參考已知到哪（不含）；-1＝還沒收到任何參考
  Stats st;
  int delay_ms = -1;
  int64_t active_frames = 0;
  double em_s = 0, el_s = 0;
  bool conv = false;

  void Build() {
    webrtc::AudioProcessingBuilder b;
    if (opt.aec) b.SetEchoControlFactory(std::make_unique<Aec3Factory>(MakeConfig(opt)));
    apm = b.Create();
    webrtc::AudioProcessing::Config c;
    c.pipeline.maximum_internal_processing_rate = 16000;
    c.echo_canceller.enabled = opt.aec;
    c.echo_canceller.mobile_mode = false;  // AEC3（不是舊的 AECM）
    c.echo_canceller.export_linear_aec_output = true;
    c.high_pass_filter.enabled = opt.hpf;
    c.noise_suppression.enabled = opt.ns;
    c.noise_suppression.level = static_cast<webrtc::AudioProcessing::Config::NoiseSuppression::Level>(
        std::max(0, std::min(3, opt.ns_level)));
    c.gain_controller2.enabled = opt.agc;
    c.gain_controller2.adaptive_digital.enabled = opt.agc;
    apm->ApplyConfig(c);
    apm->Initialize();
  }

  // 讀參考時間軸 [idx, idx+n)；超出已知範圍＝0。回傳缺了幾點
  int Read(int64_t idx, float* out, int n) {
    int miss = 0;
    for (int i = 0; i < n; i++) {
      int64_t t = idx + i;
      if (known < 0 || t >= known || t < known - kRing + kRate) {
        out[i] = 0.f;
        if (known < 0 || t >= known) miss++;
      } else {
        out[i] = ring[static_cast<size_t>(((t % kRing) + kRing) % kRing)];
      }
    }
    return miss;
  }

  void Write(int64_t idx, const float* x, int n) {
    if (n <= 0) return;
    // 時鐘對不上（差太多）：整個重來
    if (known >= 0 && (idx > known + kRate * 4 || idx + n < known - kRing / 2)) known = -1;
    if (known < 0) known = idx;
    // 中間有空洞＝那段沒聲音
    for (int64_t t = known; t < idx; t++) ring[static_cast<size_t>(((t % kRing) + kRing) % kRing)] = 0.f;
    for (int i = 0; i < n; i++) {
      int64_t t = idx + i;
      ring[static_cast<size_t>(((t % kRing) + kRing) % kRing)] = x ? x[i] : 0.f;
    }
    known = std::max(known, idx + n);
  }
};

Engine::Engine(const Options& o) : p_(new Impl) {
  p_->opt = o;
  p_->Build();
}
Engine::~Engine() = default;

void Engine::PushRef(int64_t idx, const float* x, int n) {
  std::lock_guard<std::mutex> l(p_->mu);
  p_->Write(idx, x, n);
}
void Engine::PushSilence(int64_t idx, int n) {
  std::lock_guard<std::mutex> l(p_->mu);
  p_->Write(idx, nullptr, n);
}
int64_t Engine::RefKnownUntil() {
  std::lock_guard<std::mutex> l(p_->mu);
  return p_->known;
}

void Engine::Process(int64_t cap_idx, const int16_t* in, int16_t* out, float* ref_out, float* lin_out) {
  auto t0 = std::chrono::steady_clock::now();
  float ref[kFrame];
  int miss;
  {
    std::lock_guard<std::mutex> l(p_->mu);
    miss = p_->Read(cap_idx + p_->opt.lead_samples, ref, kFrame);
  }
  if (miss) p_->st.ref_missing++;
  int16_t r16[kFrame], rout[kFrame];
  for (int i = 0; i < kFrame; i++) r16[i] = ToS16(ref[i]);
  if (ref_out) std::memcpy(ref_out, ref, sizeof(ref));
  webrtc::StreamConfig sc(kRate, 1);
  p_->apm->ProcessReverseStream(r16, sc, sc, rout);
  p_->apm->set_stream_delay_ms(0);
  p_->apm->ProcessStream(in, sc, sc, out);
  if (lin_out) {
    // 給神經網路的輸入：平常用 AEC3「線性」輸出（學生聲音最完整）；
    // 剛開始還沒收斂（老師講不到 1 秒、還沒估出延遲）或線性濾波器發散時，改用 AEC3 完整輸出（回音壓最乾淨），避免一開場就自己打斷自己。
    double er = 0, em = 0, el = 0;
    for (int i = 0; i < kFrame; i++) { er += ref[i] * ref[i]; em += (double)in[i] * in[i]; }
    if (er > kFrame * 1e-6) p_->active_frames++;
    std::array<float, 160> lin[1];
    bool have = p_->apm->GetLinearAecOutput(rtc::ArrayView<std::array<float, 160>>(lin, 1));
    if (have) for (int i = 0; i < kFrame; i++) el += (double)lin[0][i] * lin[0][i];
    // 線性濾波器壓了多少（只在老師有聲音時更新，0.5 秒平滑）
    if (er > kFrame * 1e-6 && have) {
      p_->em_s = p_->em_s * 0.95 + em * 0.05;
      p_->el_s = p_->el_s * 0.95 + el * 0.05;
    }
    double lin_erle = 10 * std::log10((p_->em_s + 1) / (p_->el_s + 1));
    p_->st.lin_erle = static_cast<float>(lin_erle);
    // 12/22 實機：平板喇叭有動態音效＋失真，線性濾波器常常只能消約 6 dB，以前要求 12 dB 會一直停在「完整輸出」，
    // 把學生聲音一起壓掉（要用叫的才插得了話）。改成老師出聲滿 3 秒、估出延遲就切換，剩下的回音交給神經網路。
    if (!p_->conv && p_->active_frames >= 300 && p_->delay_ms >= 0) p_->conv = true;
    bool conv = p_->opt.aec && have && p_->conv;
    bool diverged = el > em * 2.0 + kFrame * 4.0;
    p_->st.using_linear = conv && !diverged;
    if (have && !diverged)
      for (int i = 0; i < kFrame; i++) lin_out[i] = lin[0][i] / 32768.f;
    else
      for (int i = 0; i < kFrame; i++) lin_out[i] = out[i] / 32768.f;
  }
  auto s = p_->apm->GetStatistics();
  if (s.delay_ms) p_->delay_ms = *s.delay_ms;
  p_->st.delay_ms = p_->delay_ms;
  if (s.echo_return_loss) p_->st.erl = *s.echo_return_loss;
  if (s.echo_return_loss_enhancement) p_->st.erle = *s.echo_return_loss_enhancement;
  float ms = std::chrono::duration<float, std::milli>(std::chrono::steady_clock::now() - t0).count();
  p_->st.last_ms = ms;
  p_->st.frames++;
  p_->st.avg_ms = p_->st.frames == 1 ? ms : p_->st.avg_ms * 0.99f + ms * 0.01f;
  p_->st.max_ms = std::max(p_->st.max_ms * 0.999f, ms);
}

void Engine::AlignedRef(int64_t cap_idx, float* out, int n) {
  std::lock_guard<std::mutex> l(p_->mu);
  int d = p_->delay_ms < 0 ? 0 : p_->delay_ms;
  p_->Read(cap_idx + p_->opt.lead_samples - static_cast<int64_t>(d) * (kRate / 1000), out, n);
}

void Engine::SetOptions(const Options& o) {
  p_->opt = o;
  p_->Build();
  p_->delay_ms = -1;
  p_->active_frames = 0; p_->conv = false; p_->em_s = p_->el_s = 0;
}

Stats Engine::GetStats() { return p_->st; }

void Engine::Reset() {
  {
    std::lock_guard<std::mutex> l(p_->mu);
    p_->known = -1;
  }
  p_->Build();
  p_->delay_ms = -1;
  p_->active_frames = 0; p_->conv = false; p_->em_s = p_->el_s = 0;
  p_->st = Stats();
}

struct Agc::Impl {
  rtc::scoped_refptr<webrtc::AudioProcessing> apm;
};
Agc::Agc() : p_(new Impl) {
  p_->apm = webrtc::AudioProcessingBuilder().Create();
  webrtc::AudioProcessing::Config c;
  c.gain_controller2.enabled = true;
  c.gain_controller2.adaptive_digital.enabled = true;
  p_->apm->ApplyConfig(c);
  p_->apm->Initialize();
}
Agc::~Agc() = default;
void Agc::Process(int16_t* x) {
  webrtc::StreamConfig sc(kRate, 1);
  p_->apm->ProcessStream(x, sc, sc, x);
}

}  // namespace ntaec
