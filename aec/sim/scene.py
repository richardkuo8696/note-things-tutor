"""產生模擬外放場景：老師（複製聲音）從平板喇叭出來、經過房間回到麥克風；學生（他本人的聲音）在 50 cm 外說話。
輸出 16 kHz：ref.wav（網頁播出的老師聲音）、mic.wav（麥克風收到的）、near.wav（學生在麥克風的乾淨聲音，評分用）、
near_mask.npy（學生說話的位置）。"""
import sys, json, glob, subprocess, numpy as np, soundfile as sf, scipy.signal as ss, pyroomacoustics as pra

SR = 16000
rng = np.random.default_rng(int(sys.argv[2]) if len(sys.argv) > 2 else 1)

def load(p):
    a = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
    return np.frombuffer(a, np.int16).astype(np.float32) / 32768

def norm(x, db):
    return x / (np.sqrt(np.mean(x[np.abs(x) > 1e-4] ** 2)) + 1e-9) * 10 ** (db / 20)

def make(out, kind='dt', ser=-5.0, dur=60, rt60=0.35, spk_dist=0.12, nl=1.0):
    clips = sorted(glob.glob('/tmp/sim/raw/clone/*.mp3'))
    rng.shuffle(clips)
    far = []
    n = 0
    for c in clips:
        x = load(c)
        far += [x, np.zeros(int(SR * rng.uniform(0.2, 0.9)), np.float32)]
        n += len(x)
        if n > dur * SR: break
    far = np.concatenate(far)[: dur * SR]
    far = norm(far, -20)
    near_src = load('/tmp/sim/raw/near.wav' if rng.random() < .5 else '/tmp/sim/raw/near2.wav')
    near = np.zeros(dur * SR, np.float32)
    mask = np.zeros(dur * SR, bool)
    if kind in ('dt', 'near'):
        # 學生插話：每 6–9 秒說 1.2–3 秒（模擬「等一下」「我不懂」這種打斷）
        t = 3.0
        while t < dur - 3:
            L = rng.uniform(1.2, 3.0)
            s0 = int(rng.uniform(0, len(near_src) - L * SR - 1))
            seg = near_src[s0: s0 + int(L * SR)]
            i = int(t * SR)
            near[i: i + len(seg)] = seg
            t += L + rng.uniform(5, 8)
        mask = np.abs(ss.lfilter(np.ones(400) / 400, 1, np.abs(near))) > 3e-3
        near = norm(near, -26)
    if kind == 'near':
        far[:] = 0
    # 喇叭：小喇叭低頻出不來＋大聲時失真
    spk = ss.sosfilt(ss.butter(2, 280, 'hp', fs=SR, output='sos'), far)
    if nl:  # nl＝失真程度：0.5 輕微、1 中等、2.5 很重（小喇叭開最大聲）
        pk = np.max(np.abs(spk)) + 1e-9
        spk = np.tanh(nl * spk / pk) / np.tanh(nl) * pk
    room_dim = [4.2, 3.6, 2.7]
    e_abs, max_order = pra.inverse_sabine(rt60, room_dim)
    room = pra.ShoeBox(room_dim, fs=SR, materials=pra.Material(e_abs), max_order=min(max_order, 12))
    micpos = np.array([2.0, 1.6, 0.85])
    room.add_source(micpos + [spk_dist, 0.03, -0.01], signal=spk)
    room.add_source(micpos + [-0.15, 0.45, 0.2], signal=near)
    room.add_microphone(micpos)
    room.compute_rir()
    room.simulate()
    # 分開取得兩個聲源在麥克風的訊號（用 RIR 自己卷積）
    echo = ss.fftconvolve(spk, room.rir[0][0])[: dur * SR]
    nearm = ss.fftconvolve(near, room.rir[0][1])[: dur * SR]
    # 控制「回音／學生聲音」比例（SER，學生說話時）
    if kind == 'dt':
        e = np.sqrt(np.mean(echo ** 2)); v = np.sqrt(np.mean(nearm[mask] ** 2))
        nearm = nearm * (e / v) * 10 ** (-ser / 20)
    noise = ss.lfilter([1], [1, -0.95], rng.standard_normal(dur * SR)).astype(np.float32)
    noise = norm(noise, -62)
    mic = echo + nearm + noise
    pk = np.max(np.abs(mic))
    if pk > 0.95: mic, nearm, echo = mic / pk * .95, nearm / pk * .95, echo / pk * .95
    sf.write(out + '/ref.wav', far, SR, subtype='PCM_16')
    sf.write(out + '/mic.wav', mic, SR, subtype='PCM_16')
    sf.write(out + '/near.wav', nearm, SR, subtype='PCM_16')
    sf.write(out + '/echo.wav', echo, SR, subtype='PCM_16')
    np.save(out + '/near_mask.npy', mask)
    json.dump(dict(kind=kind, ser=ser, rt60=rt60, spk_dist=spk_dist, nl=nl), open(out + '/scene.json', 'w'))

if __name__ == '__main__':
    import os
    cfg = json.loads(sys.argv[1])
    os.makedirs(cfg['out'], exist_ok=True)
    make(cfg.pop('out'), **cfg)
