"""評分：AEC3、DTLN、AEC3→DTLN 各自在模擬場景的表現。
- 回音壓了多少（ERLE，只算老師在講、學生沒講的時候）
- 誤觸發：用 App 同一個 Silero VAD（機率≥0.6 連續≥200 ms＝App 會停老師）在「只有回音」的地方觸發幾次／分鐘
- 插話偵測：學生每次開口，處理後 VAD 有沒有抓到、多久抓到
- 學生聲音保真度（SI-SDR，越高越好；給聽寫用）
- 每格運算時間"""
import sys, json, time, subprocess, numpy as np, soundfile as sf
import onnxruntime as ort
from ai_edge_litert.interpreter import Interpreter

SR = 16000
import os
FLAGS = os.environ.get('AEC_FLAGS', '1 0 0 0 800').split()
VAD = ort.InferenceSession('/home/user/note-things-tutor/vendor/silero/silero_vad_v5.onnx')

def vad_probs(x):
    st = np.zeros((2, 1, 128), np.float32); ctx = np.zeros(64, np.float32); out = []
    for i in range(0, len(x) - 512, 512):
        ch = x[i:i + 512].astype(np.float32)
        p, st = VAD.run(None, {'input': np.concatenate([ctx, ch])[None], 'state': st, 'sr': np.array(16000, np.int64)})
        ctx = ch[-64:]; out.append(float(p[0, 0]))
    return np.array(out)  # 每 32 ms 一個

def runs(b, need):  # 連續 True 至少 need 格的段落起點
    ev = []; c = 0
    for i, v in enumerate(b):
        c = c + 1 if v else 0
        if c == need: ev.append(i - need + 1)
    return ev

class DTLN:
    def __init__(self, size):
        p = os.environ.get('DTLN_DIR', '/tmp/src/DTLN-aec/pretrained_models') + '/dtln_aec_%d_' % size
        self.i1 = Interpreter(model_path=p + '1.tflite', num_threads=1); self.i1.allocate_tensors()
        self.i2 = Interpreter(model_path=p + '2.tflite', num_threads=1); self.i2.allocate_tensors()
    def run(self, mic, lpb):
        i1, i2 = self.i1, self.i2
        d1, o1, d2, o2 = i1.get_input_details(), i1.get_output_details(), i2.get_input_details(), i2.get_output_details()
        s1 = np.zeros(d1[1]['shape'], np.float32); s2 = np.zeros(d2[1]['shape'], np.float32)
        B, S = 512, 128
        pad = np.zeros(B - S)
        a = np.concatenate([pad, mic, pad]); l = np.concatenate([pad, lpb, pad])
        out = np.zeros(len(a)); ib = np.zeros(B, np.float32); lb = np.zeros(B, np.float32); ob = np.zeros(B)
        nb = (len(a) - (B - S)) // S; t0 = time.perf_counter()
        for k in range(nb):
            ib[:-S] = ib[S:]; ib[-S:] = a[k * S:k * S + S]; lb[:-S] = lb[S:]; lb[-S:] = l[k * S:k * S + S]
            F = np.fft.rfft(ib).astype(np.complex64); LF = np.fft.rfft(lb).astype(np.complex64)
            i1.set_tensor(d1[0]['index'], np.abs(F).reshape(1, 1, -1).astype(np.float32))
            i1.set_tensor(d1[2]['index'], np.abs(LF).reshape(1, 1, -1).astype(np.float32))
            i1.set_tensor(d1[1]['index'], s1); i1.invoke()
            m = i1.get_tensor(o1[0]['index']); s1 = i1.get_tensor(o1[1]['index'])
            est = np.fft.irfft(F * m).reshape(1, 1, -1).astype(np.float32)
            i2.set_tensor(d2[1]['index'], s2); i2.set_tensor(d2[0]['index'], est); i2.set_tensor(d2[2]['index'], lb.reshape(1, 1, -1))
            i2.invoke(); ob2 = i2.get_tensor(o2[0]['index']); s2 = i2.get_tensor(o2[1]['index'])
            ob[:-S] = ob[S:]; ob[-S:] = 0; ob += np.squeeze(ob2); out[k * S:k * S + S] = ob[:S]
        ms = (time.perf_counter() - t0) / nb * 1000
        return out[B - S:B - S + len(mic)].astype(np.float32), ms

def sisdr(ref, est):
    a = np.dot(est, ref) / (np.dot(ref, ref) + 1e-9); t = a * ref; e = est - t
    return 10 * np.log10(np.sum(t ** 2) / (np.sum(e ** 2) + 1e-9))

def score(d, y, name, extra=None):
    mic = sf.read(d + '/mic.wav')[0]; near = sf.read(d + '/near.wav')[0]; ref = sf.read(d + '/ref.wav')[0]
    mask = np.load(d + '/near_mask.npy')
    # 處理本身有幾毫秒延遲（AEC3 約 8 ms、降噪再 6 ms）：先對齊再評分
    import scipy.signal as ss
    tgt = near if np.any(near) else mic
    a = tgt[SR * 3:SR * 33]; b = y[SR * 3:SR * 33]
    c = ss.correlate(b, a, 'full', method='fft'); lg = ss.correlation_lags(len(b), len(a))
    ok = np.abs(lg) < 800; lag = int(lg[ok][np.argmax(np.abs(c[ok]))])
    if lag > 0: y = np.concatenate([y[lag:], np.zeros(lag)])
    extra = dict(extra or {}, lag_ms=round(lag / 16, 1))
    n = min(len(y), len(mic)); y = y[:n]
    # 老師在講、學生沒講（每 32 ms 一格）
    fr = lambda v: v[:n // 512 * 512].reshape(-1, 512)
    farA = np.sqrt(np.mean(fr(ref) ** 2, 1)) > 3e-3; nearA = fr(mask).any(1)
    single = farA & ~nearA
    E = lambda v: np.mean(fr(v)[single] ** 2) + 1e-12
    erle = 10 * np.log10(E(mic) / E(y)) if single.any() else 0
    p = vad_probs(y); m = min(len(p), len(single)); p = p[:m]
    hit = p >= 0.6
    # 誤觸發：在學生沒講（往後留 0.5 秒緩衝）的地方，連續 ≥200 ms（7 格×32 ms）
    quiet = ~np.convolve(nearA[:m].astype(float), np.ones(16), 'full')[:m].astype(bool)
    fa = [e for e in runs(hit & quiet, 7)]
    mins = len(p) * 0.032 / 60
    # 插話偵測
    segs = []; inseg = False
    for i, v in enumerate(nearA[:m]):
        if v and not inseg: s0 = i; inseg = True
        if not v and inseg: segs.append((s0, i)); inseg = False
    det = []; lat = []
    for s0, s1 in segs:
        ev = runs(hit[s0:min(m, s1 + 10)], 7)
        det.append(bool(ev))
        if ev: lat.append((ev[0] + 7) * 32)
    r = dict(name=name, erle_db=round(erle, 1), false_trig_per_min=round(len(fa) / mins, 2),
             barge_detect=f'{sum(det)}/{len(det)}' if det else '-', fa_at_s=[round(e * 0.032, 1) for e in fa][:8], barge_latency_ms=int(np.median(lat)) if lat else None)
    if mask.any():
        r['near_sisdr_db'] = round(sisdr(near[:n][mask[:n]], y[mask[:n]]), 1)
    if extra: r.update(extra)
    return r

def pipeline(d, aecsim='/tmp/sim/aecsim', sizes=(128,), off=0, dt_models=None):
    res = []
    mic = sf.read(d + '/mic.wav', dtype='float32')[0]; ref = sf.read(d + '/ref.wav', dtype='float32')[0]
    res.append(score(d, mic, '原始麥克風'))
    nr = sf.read(d + '/near.wav', dtype='float32')[0]
    if np.any(nr): res.append(score(d, nr, '上限：只有學生聲音'))
    j = json.loads(subprocess.run([aecsim, d + '/mic.wav', d + '/ref.wav', d + '/aec.wav', d + '/refal.wav', str(off)] + FLAGS, capture_output=True, text=True).stdout)
    aec = sf.read(d + '/aec.wav', dtype='float32')[0]; refal = sf.read(d + '/refal.wav', dtype='float32')[0]
    res.append(score(d, aec, 'AEC3', dict(ms_per_10ms=round(j['avg_ms'], 3), aec_delay_ms=j['delay_ms'])))
    lin = sf.read(d + '/aec_lin.wav', dtype='float32')[0]
    res.append(score(d, lin, 'AEC3線性'))
    for s in sizes:
        dm = (dt_models or {}).get(s) or DTLN(s)
        y, ms = dm.run(mic, ref); res.append(score(d, y, f'DTLN{s}', dict(ms_per_8ms=round(ms, 2))))
        y2, ms2 = dm.run(aec, refal); sf.write(d + f'/aec_dtln{s}.wav', y2, SR, subtype='PCM_16')
        res.append(score(d, y2, f'AEC3→DTLN{s}', dict(ms_per_8ms=round(ms2, 2))))
        y3, ms3 = dm.run(lin, refal); sf.write(d + f'/lin_dtln{s}.wav', y3, SR, subtype='PCM_16')
        res.append(score(d, y3, f'AEC3線性→DTLN{s}', dict(ms_per_8ms=round(ms3, 2))))
        # 實際 App 的做法：沒收斂前輸出 AEC3 完整結果，收斂 1 秒後 200 ms 淡入「線性→DTLN」
        cv = np.fromfile(d + '/aec_conv.bin', np.uint8)
        k = int(np.argmax(cv)) if cv.any() else len(cv)
        t = (k + 100) * 160; w = np.clip((np.arange(len(y3)) - t) / 3200, 0, 1).astype(np.float32)
        aecd = np.concatenate([np.zeros(320, np.float32), aec])[:len(y3)]  # AEC3 輸出延後 20 ms 對齊 DTLN
        y4 = (1 - w) * aecd + w * y3
        res.append(score(d, y4, f'App 混合{s}', dict(conv_s=round(k / 100, 1))))
    return res

if __name__ == '__main__':
    d = sys.argv[1]; sizes = tuple(int(x) for x in (sys.argv[2] if len(sys.argv) > 2 else '128').split(','))
    off = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    for r in pipeline(d, sizes=sizes, off=off): print(json.dumps(r, ensure_ascii=False))
