#!/usr/bin/env python3
"""把 DTLN-aec 的 .tflite 縮小成 .ntq（APK 用；App 開麥克風時由 NTAec.java 還原成原本的 tflite）。

大權重（≥4000 bytes 的 float32）改存 int8＋每列一個比例，其餘位元組原封不動。
檔案（little-endian）：'NTQ1'、int32 tflite 大小、int32 段數，每段 [int32 位置, int32 列數, int32 每列點數]，
接著各段的比例（float32 × 列數）、各段的 int8，最後是其他原樣位元組。
用法：pack_models.py 模型資料夾 輸出資料夾
"""
import glob, os, struct, sys
import numpy as np


def u32(b, p): return struct.unpack_from('<I', b, p)[0]
def fld(b, t, i):  # flatbuffer：表格 t 的第 i 個欄位位置（沒有回 0）
    vt = t - struct.unpack_from('<i', b, t)[0]
    o = 4 + 2 * i
    v = struct.unpack_from('<H', b, vt + o)[0] if o < struct.unpack_from('<H', b, vt)[0] else 0
    return t + v if v else 0
def ref(b, p): return p + u32(b, p)


def weights(b):
    """回傳 [(位置, 列數, 每列點數)]：Model.subgraphs[0].tensors 裡的 float32 大權重"""
    m = u32(b, 0)
    sg = ref(b, fld(b, m, 2)); bufs = ref(b, fld(b, m, 4))
    g = ref(b, sg + 4); ts = ref(b, fld(b, g, 0)); out = {}
    for i in range(u32(b, ts)):
        t = ref(b, ts + 4 + 4 * i)
        ty = fld(b, t, 1); bi = fld(b, t, 2); sh = fld(b, t, 0)
        if (b[ty] if ty else 0) != 0 or not bi or not sh: continue
        buf = ref(b, bufs + 4 + 4 * u32(b, bi)); d = fld(b, buf, 0)
        if not d: continue
        d = ref(b, d); n = u32(b, d)
        if n < 4000: continue
        s = ref(b, sh); shape = struct.unpack_from('<%di' % u32(b, s), b, s + 4)
        if len(shape) < 2: continue
        assert int(np.prod(shape)) * 4 == n
        out[d + 4] = (d + 4, shape[0], n // 4 // shape[0])
    return [out[k] for k in sorted(out)]


def pack(b):
    W = weights(b); S = []; Q = []; rest = []; p = 0
    for o, r, c in W:
        w = np.frombuffer(b, '<f4', r * c, o).reshape(r, c)
        s = (np.abs(w).max(1) / 127).astype('<f4'); s[s == 0] = 1
        S.append(s.tobytes()); Q.append(np.clip(np.rint(w / s[:, None]), -127, 127).astype('i1').tobytes())
        rest.append(b[p:o]); p = o + r * c * 4
    rest.append(b[p:])
    return b'NTQ1' + struct.pack('<ii', len(b), len(W)) + b''.join(struct.pack('<iii', *w) for w in W) + b''.join(S) + b''.join(Q) + b''.join(rest)


def unpack(q):  # 跟 NTAec.java 的 Dtln.load 同一套
    assert q[:4] == b'NTQ1'
    n, k = struct.unpack_from('<ii', q, 4); W = [struct.unpack_from('<iii', q, 12 + 12 * i) for i in range(k)]
    out = bytearray(n); ps = 12 + 12 * k; pq = ps + 4 * sum(w[1] for w in W); pr = pq + sum(w[1] * w[2] for w in W); p = 0
    for o, r, c in W:
        out[p:o] = q[pr:pr + o - p]; pr += o - p
        s = np.frombuffer(q, '<f4', r, ps); ps += 4 * r
        out[o:o + r * c * 4] = (np.frombuffer(q, 'i1', r * c, pq).reshape(r, c) * s[:, None]).astype('<f4').tobytes(); pq += r * c
        p = o + r * c * 4
    out[p:] = q[pr:]
    return bytes(out)


if __name__ == '__main__':
    src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
    fs = sorted(glob.glob(src + '/dtln_aec_*.tflite'))
    assert len(fs) == 4, fs
    for f in fs:
        b = open(f, 'rb').read(); q = pack(b); r = unpack(q)
        assert len(r) == len(b) and weights(r) == weights(b)
        o = os.path.join(dst, os.path.basename(f)[:-7] + '.ntq'); open(o, 'wb').write(q)
        print(o, len(b), '->', len(q), len(weights(b)), 'weights')
