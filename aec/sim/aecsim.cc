// 電腦上的模擬：mic.wav（含回音）＋ref.wav（播出的老師聲音，時間軸＝播出時間）→ out.wav（AEC3 後）、refal.wav（對齊後參考）
// 用法：aecsim mic.wav ref.wav out.wav refal.wav [ref_offset_ms] [aec ns agc]
// ref_offset_ms：模擬「參考訊號的時間戳記誤差」（正＝參考標得比實際晚）
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <string>
#include "../native/ntaec.h"

static std::vector<int16_t> ReadWav(const char* p) {
  FILE* f = fopen(p, "rb"); if (!f) { perror(p); exit(1); }
  fseek(f, 0, SEEK_END); long n = ftell(f); fseek(f, 44, SEEK_SET);
  std::vector<int16_t> v((n - 44) / 2); fread(v.data(), 2, v.size(), f); fclose(f); return v;
}
static void WriteWav(const char* p, const std::vector<int16_t>& v) {
  FILE* f = fopen(p, "wb"); int sr = 16000, br = 32000, ds = v.size() * 2, cs = 36 + ds; short a = 1, ch = 1, ba = 2, bps = 16; int fs = 16;
  fwrite("RIFF", 1, 4, f); fwrite(&cs, 4, 1, f); fwrite("WAVEfmt ", 1, 8, f); fwrite(&fs, 4, 1, f); fwrite(&a, 2, 1, f); fwrite(&ch, 2, 1, f);
  fwrite(&sr, 4, 1, f); fwrite(&br, 4, 1, f); fwrite(&ba, 2, 1, f); fwrite(&bps, 2, 1, f); fwrite("data", 1, 4, f); fwrite(&ds, 4, 1, f);
  fwrite(v.data(), 2, v.size(), f); fclose(f);
}
int main(int argc, char** argv) {
  if (argc < 5) { fprintf(stderr, "usage\n"); return 1; }
  auto mic = ReadWav(argv[1]); auto ref = ReadWav(argv[2]);
  int off = argc > 5 ? atoi(argv[5]) : 0;
  ntaec::Options o; if (argc > 8) { o.aec = atoi(argv[6]); o.ns = atoi(argv[7]); o.agc = atoi(argv[8]); }
  if (argc > 9) o.transparent = atoi(argv[9]);
  if (argc > 10) o.lead_samples = atoi(argv[10]);
  ntaec::Engine e(o);
  size_t n = std::min(mic.size(), ref.size()) / 160 * 160;
  std::vector<int16_t> out(n); std::vector<int16_t> ral(n); std::vector<int16_t> lin(n); std::vector<uint8_t> conv(n / 160);
  const int64_t base = 1000000;  // 任意原點
  // 參考以 20 ms 一包、提前 300 ms 送達（模擬網頁先算好再播）
  size_t pushed = 0; std::vector<float> fb(320);
  double tot = 0, mx = 0;
  for (size_t i = 0; i < n; i += 160) {
    while (pushed < n && pushed < i + 4800) {  // 參考比播出早到 300 ms
      for (int k = 0; k < 320; k++) fb[k] = pushed + k < ref.size() ? ref[pushed + k] / 32768.f : 0.f;
      e.PushRef(base + pushed + off * 16, fb.data(), 320); pushed += 320;
    }
    float lf[160]; e.Process(base + i, &mic[i], &out[i], nullptr, lf);
    for (int k = 0; k < 160; k++) { float v = lf[k] * 32767.f; lin[i + k] = v > 32767 ? 32767 : v < -32768 ? -32768 : (int16_t)v; }
    float al[160]; e.AlignedRef(base + i, al, 160);
    for (int k = 0; k < 160; k++) { float v = al[k] * 32767.f; ral[i + k] = v > 32767 ? 32767 : v < -32768 ? -32768 : (int16_t)v; }
    auto s = e.GetStats(); conv[i / 160] = s.using_linear; tot += s.last_ms; if (s.last_ms > mx) mx = s.last_ms;
  }
  WriteWav(argv[3], out); WriteWav(argv[4], ral); { std::string p = argv[3]; p = p.substr(0, p.size() - 4) + "_lin.wav"; WriteWav(p.c_str(), lin); }
  { std::string p = argv[3]; p = p.substr(0, p.size() - 4) + "_conv.bin"; FILE* f = fopen(p.c_str(), "wb"); fwrite(conv.data(), 1, conv.size(), f); fclose(f); }
  auto s = e.GetStats();
  printf("{\"frames\":%lld,\"avg_ms\":%.4f,\"max_ms\":%.3f,\"delay_ms\":%d,\"erle\":%.2f,\"ref_missing\":%lld}\n", (long long)s.frames, tot / s.frames, mx, s.delay_ms, s.erle, (long long)s.ref_missing);
}
