package tw.richard.notes;

import android.content.Context;

import org.tensorflow.lite.Interpreter;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.HashMap;
import java.util.Map;

/**
 * DTLN-aec 神經網路殘留回音抑制（Westhausen & Meyer 2021，MIT 授權，github.com/breizhn/DTLN-aec）。
 * 16 kHz，每 128 點（8 ms）跑一次，視窗 512 點；輸出比輸入晚 384 點（24 ms）。
 * 輸入：AEC3 線性輸出（mic）＋對齊後的老師聲音（lpb）。輸出：只剩學生聲音。
 */
final class Dtln {
    static final int BLOCK = 512, SHIFT = 128, BINS = BLOCK / 2 + 1;
    final Interpreter m1, m2;
    final float[][][] mag = new float[1][1][BINS], lmag = new float[1][1][BINS], mask = new float[1][1][BINS];
    final float[][][] est = new float[1][1][BLOCK], lblk = new float[1][1][BLOCK], oblk = new float[1][1][BLOCK];
    float[][][][] s1, s1o, s2, s2o;
    final float[] inBuf = new float[BLOCK], lpbBuf = new float[BLOCK], outBuf = new float[BLOCK];
    final float[] re = new float[BLOCK], im = new float[BLOCK], lre = new float[BLOCK], lim = new float[BLOCK];
    final Fft fft = new Fft(BLOCK);
    long runs; double nsSum; float lastMs, avgMs;

    Dtln(Context c, String base) throws Exception {
        Interpreter.Options o = new Interpreter.Options();
        o.setNumThreads(1);
        m1 = new Interpreter(load(c, base + "_1.ntq"), o);
        m2 = new Interpreter(load(c, base + "_2.ntq"), o);
        int[] a = m1.getInputTensor(1).shape(), b = m2.getInputTensor(1).shape();
        s1 = new float[a[0]][a[1]][a[2]][a[3]]; s1o = new float[a[0]][a[1]][a[2]][a[3]];
        s2 = new float[b[0]][b[1]][b[2]][b[3]]; s2o = new float[b[0]][b[1]][b[2]][b[3]];
    }

    /** 模型在 APK 裡存成 .ntq（大權重 int8＋每列比例，見 aec/pack_models.py），這裡還原成原本的 tflite */
    static ByteBuffer load(Context c, String name) throws Exception {
        try (InputStream in = c.getAssets().open(name)) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(Math.max(1 << 16, in.available()));
            byte[] b = new byte[1 << 16]; int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return unpack(o.toByteArray());
        }
    }

    static ByteBuffer unpack(byte[] q) throws Exception {
        ByteBuffer h = ByteBuffer.wrap(q).order(ByteOrder.LITTLE_ENDIAN);
        if (q.length < 12 || q[0] != 'N' || q[1] != 'T' || q[2] != 'Q' || q[3] != '1') throw new Exception("模型格式不對");
        int size = h.getInt(4), k = h.getInt(8), ps = 12 + 12 * k, rows = 0, cells = 0;
        for (int i = 0; i < k; i++) { rows += h.getInt(16 + 12 * i); cells += h.getInt(16 + 12 * i) * h.getInt(20 + 12 * i); }
        int pq = ps + 4 * rows, pr = pq + cells, p = 0;
        ByteBuffer out = ByteBuffer.allocateDirect(size).order(ByteOrder.nativeOrder());
        for (int i = 0; i < k; i++) {
            int at = h.getInt(12 + 12 * i), r = h.getInt(16 + 12 * i), m = h.getInt(20 + 12 * i);
            out.position(p); out.put(q, pr, at - p); pr += at - p;
            FloatBuffer f = out.asFloatBuffer();   // position 現在就是 at
            float[] line = new float[m];
            for (int y = 0; y < r; y++, ps += 4, pq += m) {
                float g = h.getFloat(ps);
                for (int x = 0; x < m; x++) line[x] = q[pq + x] * g;
                f.put(line);
            }
            p = at + r * m * 4;
        }
        out.position(p); out.put(q, pr, size - p);
        out.rewind();
        return out;
    }

    void reset() {
        for (float[][][] x : s1) for (float[][] y : x) for (float[] z : y) java.util.Arrays.fill(z, 0);
        for (float[][][] x : s2) for (float[][] y : x) for (float[] z : y) java.util.Arrays.fill(z, 0);
        java.util.Arrays.fill(inBuf, 0); java.util.Arrays.fill(lpbBuf, 0); java.util.Arrays.fill(outBuf, 0);
    }

    /** 128 點進、128 點出 */
    void hop(float[] mic, float[] lpb, float[] out) {
        long t0 = System.nanoTime();
        System.arraycopy(inBuf, SHIFT, inBuf, 0, BLOCK - SHIFT);
        System.arraycopy(mic, 0, inBuf, BLOCK - SHIFT, SHIFT);
        System.arraycopy(lpbBuf, SHIFT, lpbBuf, 0, BLOCK - SHIFT);
        System.arraycopy(lpb, 0, lpbBuf, BLOCK - SHIFT, SHIFT);
        System.arraycopy(inBuf, 0, re, 0, BLOCK); java.util.Arrays.fill(im, 0);
        fft.run(re, im, false);
        System.arraycopy(lpbBuf, 0, lre, 0, BLOCK); java.util.Arrays.fill(lim, 0);
        fft.run(lre, lim, false);
        for (int k = 0; k < BINS; k++) {
            mag[0][0][k] = (float) Math.sqrt(re[k] * re[k] + im[k] * im[k]);
            lmag[0][0][k] = (float) Math.sqrt(lre[k] * lre[k] + lim[k] * lim[k]);
        }
        Map<Integer, Object> o1 = new HashMap<>();
        o1.put(0, mask); o1.put(1, s1o);
        m1.runForMultipleInputsOutputs(new Object[]{mag, s1, lmag}, o1);
        float[][][][] t = s1; s1 = s1o; s1o = t;
        // 遮罩乘回頻譜（實數訊號：k 與 N-k 對稱）
        for (int k = 0; k < BINS; k++) {
            float g = mask[0][0][k];
            re[k] *= g; im[k] *= g;
            if (k > 0 && k < BLOCK / 2) { re[BLOCK - k] = re[k]; im[BLOCK - k] = -im[k]; }
        }
        fft.run(re, im, true);
        for (int i = 0; i < BLOCK; i++) { est[0][0][i] = re[i]; lblk[0][0][i] = lpbBuf[i]; }
        Map<Integer, Object> o2 = new HashMap<>();
        o2.put(0, oblk); o2.put(1, s2o);
        m2.runForMultipleInputsOutputs(new Object[]{est, s2, lblk}, o2);
        t = s2; s2 = s2o; s2o = t;
        System.arraycopy(outBuf, SHIFT, outBuf, 0, BLOCK - SHIFT);
        java.util.Arrays.fill(outBuf, BLOCK - SHIFT, BLOCK, 0);
        for (int i = 0; i < BLOCK; i++) outBuf[i] += oblk[0][0][i];
        System.arraycopy(outBuf, 0, out, 0, SHIFT);
        lastMs = (System.nanoTime() - t0) / 1e6f;
        runs++;
        avgMs = runs == 1 ? lastMs : avgMs * 0.99f + lastMs * 0.01f;
    }

    void close() { try { m1.close(); m2.close(); } catch (Exception e) { } }

    /** 512 點複數 FFT（radix-2）；inverse 時含 1/N */
    static final class Fft {
        final int n; final float[] cos, sin; final int[] rev;
        Fft(int n) {
            this.n = n; cos = new float[n / 2]; sin = new float[n / 2]; rev = new int[n];
            for (int i = 0; i < n / 2; i++) { cos[i] = (float) Math.cos(2 * Math.PI * i / n); sin[i] = (float) Math.sin(2 * Math.PI * i / n); }
            int bits = Integer.numberOfTrailingZeros(n);
            for (int i = 0; i < n; i++) rev[i] = Integer.reverse(i) >>> (32 - bits);
        }
        void run(float[] re, float[] im, boolean inv) {
            for (int i = 0; i < n; i++) { int j = rev[i]; if (j > i) { float t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
            for (int len = 2; len <= n; len <<= 1) {
                int half = len >> 1, step = n / len;
                for (int i = 0; i < n; i += len)
                    for (int k = 0; k < half; k++) {
                        float wr = cos[k * step], wi = inv ? sin[k * step] : -sin[k * step];
                        int a = i + k, b = a + half;
                        float xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
                        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
                    }
            }
            if (inv) for (int i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
        }
    }
}
