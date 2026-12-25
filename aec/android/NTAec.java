package tw.richard.notes;

import android.Manifest;
import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.AudioTimestamp;
import android.media.MediaRecorder;
import android.media.audiofx.AcousticEchoCanceler;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.Locale;
import java.util.Set;

/**
 * 回音消除測試版（tw.richard.notes.aec）：App 外殼自己收音，走媒體音量（不切通話模式），
 * 先扣掉老師的聲音再交給網頁。網頁的人聲偵測、千問聽寫、老師 AI 都不變，只是收到的聲音變乾淨。
 *
 * 流程（每 10 ms）：
 *   AudioRecord（VOICE_RECOGNITION，16 kHz）→ WebRTC AEC3（參考＝網頁真正送去喇叭的聲音，依播出時間對齊）
 *   → DTLN-aec 神經網路（吃 AEC3 線性輸出＋對齊後的參考，把殘留回音清掉、保留學生聲音）
 *   → AGC2 自動增益 → 網頁（getUserMedia 被換成這條聲音）
 * 老師出聲的前約 4 秒輸出 AEC3 完整結果（回音壓最乾淨），之後固定淡入神經網路那條（雙講時學生聲音保留最多）。
 *
 * 網頁那邊的程式在 assets/aec/aec-shim.js，於每個頁面（含 iframe）載入前注入：
 *   - 換掉 getUserMedia；
 *   - 監聽所有接到喇叭的聲音節點，把播出的聲音（含壓低音量、停止）連同「播出時間」傳回來當參考。
 */
public final class NTAec {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    static final int RATE = 16000, FRAME = 160;
    static boolean libOk;
    static { try { System.loadLibrary("ntaec"); libOk = true; } catch (Throwable t) { libOk = false; } }

    static native long nCreate(int lead, int transparent);
    static native void nDestroy(long h);
    static native void nPushRef(long h, long idx, short[] a, int n);
    static native void nPushSilence(long h, long idx, int n);
    static native long nKnown(long h);
    static native void nProcess(long h, long cap, short[] in, short[] out, float[] lin, float[] refal);
    static native float[] nStats(long h);
    static native void nReset(long h);
    static native long nAgcCreate();
    static native void nAgcDestroy(long h);
    static native void nAgc(long h, short[] a);

    static NTAec I;
    public static boolean active() { return I != null && I.running; }

    /** MainActivity.make() 每建一個 WebView 就呼叫一次 */
    public static void attach(Activity a, WebView w) {
        if (I == null) I = new NTAec(a);
        I.hook(w);
    }

    final Activity act;
    final Handler ui = new Handler(Looper.getMainLooper());
    final SharedPreferences sp;
    final boolean ab = WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_ARRAY_BUFFER);
    String shim = "";
    TextView badge;
    boolean phone, open;                  // 手機版：平常只留左上角一個小標籤，點開才顯示數字（平板照舊）
    final Runnable fold = () -> { open = false; paint(); };
    String why = "";

    NTAec(Activity a) {
        act = a;
        sp = a.getSharedPreferences("aec", 0);
        try (InputStream in = a.getAssets().open("aec/aec-shim.js")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            shim = o.toString("UTF-8");
        } catch (Exception e) { why = "缺少 aec-shim.js"; }
        if (!libOk) why = "原生程式庫載入失敗";
    }

    void hook(WebView w) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            why = "WebView 版本太舊（請更新 Android System WebView）"; showBadge(); return;
        }
        if (!why.isEmpty()) { showBadge(); return; }
        Set<String> o = Collections.singleton(ORIGIN);
        WebViewCompat.addWebMessageListener(w, "NTAecPort", o, this::onMsg);
        WebViewCompat.addDocumentStartJavaScript(w, shim, o);
        showBadge();
    }

    /* ======================= 網頁 → 原生 ======================= */
    JavaScriptReplyProxy client;
    double offMs = Double.NaN; long offT = 0; double offMin = Double.MAX_VALUE;
    volatile long lastRefNs = 0;

    void onMsg(WebView v, WebMessageCompat m, Uri origin, boolean main, JavaScriptReplyProxy reply) {
        try {
            if (m.getType() == WebMessageCompat.TYPE_ARRAY_BUFFER) { onRef(ByteBuffer.wrap(m.getArrayBuffer()), System.nanoTime()); return; }
            String s = m.getData();
            if (s == null) return;
            JSONObject j = new JSONObject(s);
            String t = j.optString("t");
            if ("hi".equals(t)) reply.postMessage("{\"t\":\"hello\",\"ab\":" + ab + ",\"mode\":" + mode() + "}");
            else if ("start".equals(t)) start(reply);
            else if ("stop".equals(t)) { if (reply == client) stop(); }
            else if ("ref".equals(t)) onRef(ByteBuffer.wrap(Base64.decode(j.getString("b"), Base64.NO_WRAP)), System.nanoTime());
        } catch (Exception e) { }
    }

    /** 參考聲音：[種類 1=有聲 2=靜音, 播出時間 perf ms, 送出時 perf ms, 點數] 四個 double＋16-bit 聲音 */
    void onRef(ByteBuffer b, long recvNs) {
        b.order(ByteOrder.LITTLE_ENDIAN);
        int kind = (int) b.getDouble(0);
        double playPerf = b.getDouble(8), sendPerf = b.getDouble(16);
        int n = (int) b.getDouble(24);
        // performance.now() 和 System.nanoTime() 都是開機以來的單調時鐘，只差一個固定值；取「送達最快」那次當基準
        double d = recvNs / 1e6 - sendPerf;
        long now = System.nanoTime();
        if (d < offMin || now - offT > 20_000_000_000L) { offMin = d; offT = now; }
        if (Double.isNaN(offMs) || Math.abs(offMin - offMs) > 0.5) offMs = offMin;
        long idx = Math.round((playPerf + offMs) * 16.0);
        lastRefNs = now;
        long h = eng;
        if (h == 0 || n <= 0) return;
        if (kind == 2) { nPushSilence(h, idx, n); return; }
        short[] a = new short[n];
        b.position(32);
        b.asShortBuffer().get(a, 0, Math.min(n, (b.capacity() - 32) / 2));
        nPushRef(h, idx, a, n);
    }

    /* ======================= 收音與處理 ======================= */
    volatile boolean running;
    volatile long eng;
    Thread th;
    final Object lk = new Object();

    int mode() { return sp.getInt("mode", 0); }  // 0 完整（AEC3＋神經網路）1 只有 AEC3 2 外殼收音但不處理 3 原版（完全照以前：網頁自己收音、不經過外殼）4 手機內建（VOICE_COMMUNICATION 收音，用手機廠商自己的回音消除，不經過我們的）

    void start(JavaScriptReplyProxy reply) {
        // 原版模式：告訴網頁改用原本的收音（aec-shim.js 收到 error 就退回原本的 getUserMedia）
        if (mode() == 3) { reply.postMessage("{\"t\":\"error\",\"m\":\"off\"}"); return; }
        if (running) { client = reply; reply.postMessage("{\"t\":\"started\"}"); return; }
        // 上一次剛關、收音執行緒還在收尾：等它結束再重開（最多 1 秒）
        if (th != null && th.isAlive()) { try { th.join(1000); } catch (InterruptedException e) { } }
        if (act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            act.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 43);
            final long t0 = System.currentTimeMillis();
            ui.postDelayed(new Runnable() { public void run() {
                if (act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) start(reply);
                else if (System.currentTimeMillis() - t0 < 60000) ui.postDelayed(this, 300);
                else reply.postMessage("{\"t\":\"error\",\"m\":\"沒有麥克風權限\"}");
            } }, 300);
            return;
        }
        client = reply;
        running = true;
        th = new Thread(() -> loop(reply), "ntaec");
        th.start();
    }

    void stop() { running = false; client = null; }

    void loop(JavaScriptReplyProxy reply) {
        Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO);
        AudioRecord rec = null; AcousticEchoCanceler hwAec = null; Dtln[] dt = {null}; long h = 0, agc = 0;
        try {
            int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            recMode = mode();
            rec = new AudioRecord(recMode == 4 ? MediaRecorder.AudioSource.VOICE_COMMUNICATION : MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, RATE / 5 * 2));
            if (rec.getState() != AudioRecord.STATE_INITIALIZED) throw new Exception("麥克風開不起來");
            if (recMode == 4) {
                hw = "沒有";
                if (AcousticEchoCanceler.isAvailable()) { hwAec = AcousticEchoCanceler.create(rec.getAudioSessionId()); if (hwAec != null) { hwAec.setEnabled(true); hw = hwAec.getEnabled() ? "已開" : "開不起來"; } }
            }
            h = nCreate(LEAD, 0);
            agc = nAgcCreate();
            eng = h;
            try { dt[0] = new Dtln(act, "aec/dtln_aec_" + (net = 256)); } catch (Throwable e) { dt[0] = null; why = "神經網路載入失敗：" + e.getMessage(); }
            rec.startRecording();
            ui.post(() -> reply.postMessage("{\"t\":\"started\"}"));
            run(rec, h, agc, dt, reply);
        } catch (Throwable e) {
            String m = String.valueOf(e.getMessage());
            ui.post(() -> reply.postMessage("{\"t\":\"error\",\"m\":" + JSONObject.quote(m) + "}"));
        } finally {
            running = false;
            eng = 0;
            try { if (rec != null) { rec.stop(); rec.release(); } } catch (Exception e) { }
            if (hwAec != null) hwAec.release();
            if (h != 0) nDestroy(h);
            if (agc != 0) nAgcDestroy(agc);
            if (dt[0] != null) dt[0].close();
            ui.post(this::paint);
        }
    }

    static final int LEAD = 800;          // 參考領先 50 ms
    static final long MAX_WAIT_NS = 150_000_000L;  // 參考遲到最多等 150 ms
    static final int DT_DELAY = 384 + 64 - 128;    // AEC3 完整輸出要延後幾點，才跟「線性→神經網路」對齊
    // 量測（給畫面上的小字）
    volatile float aecMs, dtMs, totMs, waitMs, loadPct, micDb, outDb, lagMs;
    volatile int sent;
    volatile boolean clipping;
    volatile int recMode; volatile String hw = "";
    volatile int net = 256;               // 神經網路大小：預設 256；裝置跑不動自動換 128
    static final float NET_MAX_MS = 5f;   // 每 8 ms 一跳，平均超過 5 ms 就算跑不動

    void run(AudioRecord rec, long h, long agc, Dtln[] own, JavaScriptReplyProxy reply) {
        Dtln dt = own[0];
        short[] buf = new short[FRAME];
        ArrayDeque<long[]> capQ = new ArrayDeque<>();  // [capIdx, readNs]
        ArrayDeque<short[]> pcmQ = new ArrayDeque<>();
        AudioTimestamp ts = new AudioTimestamp();
        long frames = 0, tsFrame = -1, tsNs = 0;
        short[] full = new short[FRAME], outS = new short[FRAME];
        float[] lin = new float[FRAME], refal = new float[FRAME];
        float[] hopIn = new float[128], hopRef = new float[128], hopOut = new float[128];
        int hopN = 0;
        float[] dtFifo = new float[RATE]; int dtW = 0, dtR = 0;          // 神經網路輸出
        float[] fullFifo = new float[RATE]; int fW = 0, fR = 0;          // 延後的 AEC3 完整輸出
        for (int i = 0; i < DT_DELAY; i++) fullFifo[fW++] = 0;
        float w = 0; long convSince = -1;
        int far = 0; float clip = 0, gain = 2f;   // 老師出聲（含 300 ms 尾巴）、爆音比例、老師出聲時的放大倍數
        short[] batch = new short[FRAME * 2]; int bn = 0;
        long lastPaint = 0; double busy = 0, span = 0; long tLoop = System.nanoTime();
        while (running) {
            int r = rec.read(buf, 0, FRAME);
            long readNs = System.nanoTime();
            if (r <= 0) continue;
            if (r < FRAME) continue;
            frames += FRAME;
            // 每 0.5 秒更新一次「第幾個取樣點是什麼時候收進來的」
            if (frames % (RATE / 2) < FRAME || tsFrame < 0) {
                if (rec.getTimestamp(ts, AudioTimestamp.TIMEBASE_MONOTONIC) == AudioRecord.SUCCESS) { tsFrame = ts.framePosition; tsNs = ts.nanoTime; }
            }
            long capNs = tsFrame >= 0 ? tsNs + (frames - FRAME - tsFrame) * 1_000_000_000L / RATE : readNs - 10_000_000L - 20_000_000L;
            capQ.add(new long[]{Math.round(capNs / 1e6 * 16.0), readNs});
            pcmQ.add(buf.clone());
            // 參考到了（或確定沒在播、或等太久）才處理
            while (!capQ.isEmpty()) {
                long[] c = capQ.peek();
                boolean refReady = nKnown(h) >= c[0] + LEAD + FRAME;
                boolean idle = System.nanoTime() - lastRefNs > 250_000_000L;
                boolean late = System.nanoTime() - c[1] > MAX_WAIT_NS;
                if (!(refReady || idle || late)) break;
                capQ.poll(); short[] in = pcmQ.poll();
                long t0 = System.nanoTime();
                waitMs = waitMs * 0.98f + (t0 - c[1]) / 1e6f * 0.02f;
                int md = recMode == 4 || mode() == 4 ? recMode == 4 ? 4 : 0 : mode();
                nProcess(h, c[0], in, full, lin, refal);
                long t1 = System.nanoTime();
                aecMs = aecMs * 0.98f + (t1 - t0) / 1e6f * 0.02f;
                float[] st = nStats(h);
                boolean conv = st[8] > 0;
                if (conv) { if (convSince < 0) convSince = frames; } else convSince = -1;
                // 神經網路：128 點一跳
                for (int i = 0; i < FRAME; i++) {
                    fullFifo[fW] = full[i] / 32768f; fW = (fW + 1) % RATE;
                    if (dt != null && md == 0) {
                        hopIn[hopN] = lin[i]; hopRef[hopN] = refal[i]; hopN++;
                        if (hopN == 128) {
                            dt.hop(hopIn, hopRef, hopOut); hopN = 0;
                            for (int k = 0; k < 128; k++) { dtFifo[dtW] = hopOut[k]; dtW = (dtW + 1) % RATE; }
                        }
                    }
                }
                if (dt != null && net == 256 && dt.runs > 250 && dt.avgMs > NET_MAX_MS) {
                    try { Dtln small = new Dtln(act, "aec/dtln_aec_128"); dt.close(); dt = small; own[0] = small; net = 128; } catch (Throwable e) { }
                }
                if (dt != null) dtMs = dt.avgMs * 1.25f;  // 每 10 ms 平均 1.25 跳
                // 混合：老師出聲滿 3 秒再過 1 秒後 200 ms 淡入神經網路那條；發散時 50 ms 退回
                boolean useDt = dt != null && md == 0 && convSince >= 0 && frames - convSince >= RATE;
                float step = useDt ? 1f / 3200 : -1f / 800;
                double eIn = 0, eOut = 0;
                for (int i = 0; i < FRAME; i++) {
                    float f = fullFifo[fR]; fR = (fR + 1) % RATE;
                    float d = 0;
                    if (md == 0 && dt != null && dtR != dtW) { d = dtFifo[dtR]; dtR = (dtR + 1) % RATE; }
                    w = Math.max(0, Math.min(1, w + step));
                    float y = md == 2 || md == 4 ? in[i] / 32768f : md == 1 ? full[i] / 32768f : (1 - w) * f + w * d;
                    outS[i] = (short) Math.max(-32768, Math.min(32767, Math.round(y * 32767)));
                    eIn += (double) in[i] * in[i];
                }
                // 自動增益只在老師沒出聲時用。老師出聲時它會把清剩的回音當成「很小聲的人」一路放大（模擬約 20 dB），
                // 網頁就以為有人插話；所以老師出聲時改固定小幅放大，麥克風被大音量灌爆（爆音）時再壓低。
                double eRef = 0; int top = 0;
                for (int i = 0; i < FRAME; i++) { eRef += refal[i] * refal[i]; if (Math.abs((int) in[i]) >= 32000) top++; }
                far = eRef > FRAME * 1.5e-3 * 1.5e-3 ? 30 : Math.max(0, far - 1);
                clip += 0.01f * ((top >= 3 ? 1 : 0) - clip);
                clipping = clip > 0.03f;
                if (md == 4 || md == 2) { }
                else if (far > 0) {
                    float to = clipping ? 0.5f : 2f;   // −6 dB／＋6 dB
                    for (int i = 0; i < FRAME; i++) { gain += (to - gain) * 0.01f; outS[i] = (short) Math.max(-32768, Math.min(32767, Math.round(outS[i] * gain))); }
                } else {
                    double a0 = 1, a1 = 1;
                    for (int i = 0; i < FRAME; i++) a0 += (double) outS[i] * outS[i];
                    nAgc(agc, outS);
                    for (int i = 0; i < FRAME; i++) a1 += (double) outS[i] * outS[i];
                    if (a0 > FRAME * 900.0) gain = (float) Math.max(0.5, Math.min(8, Math.sqrt(a1 / a0)));  // 記住目前放大多少，老師一出聲從這裡接過去，不會突然跳一下
                }
                for (int i = 0; i < FRAME; i++) eOut += (double) outS[i] * outS[i];
                micDb = (float) (10 * Math.log10(eIn / FRAME + 1) - 90.3);
                outDb = (float) (10 * Math.log10(eOut / FRAME + 1) - 90.3);
                lagMs = st[0];
                long t2 = System.nanoTime();
                totMs = totMs * 0.98f + (t2 - t0) / 1e6f * 0.02f;
                busy += (t2 - t0); 
                System.arraycopy(outS, 0, batch, bn, FRAME); bn += FRAME;
                if (bn == batch.length) { send(batch.clone()); bn = 0; }
            }
            long now = System.nanoTime();
            span = now - tLoop;
            if (span > 1e9) { loadPct = (float) (busy / span * 100); busy = 0; tLoop = now; }
            if (now - lastPaint > 500_000_000L) { lastPaint = now; ui.post(this::paint); }
        }
    }

    /** 送給目前開麥克風的那個頁面（換頁或 iframe 重開時 client 會換） */
    void send(short[] s) {
        ui.post(() -> {
            JavaScriptReplyProxy reply = client;
            if (!running || reply == null) return;
            try {
                ByteBuffer b = ByteBuffer.allocate(s.length * 2).order(ByteOrder.LITTLE_ENDIAN);
                b.asShortBuffer().put(s);
                if (ab) reply.postMessage(b.array());
                else reply.postMessage("{\"t\":\"pcm\",\"b\":\"" + Base64.encodeToString(b.array(), Base64.NO_WRAP) + "\"}");
                sent++;
            } catch (Exception e) { }
        });
    }

    /* ======================= 畫面上的小字（點一下換模式，長按收起） ======================= */
    void showBadge() { ui.post(this::paint); }

    void paint() {
        try {
            if (badge == null) {
                badge = new TextView(act);
                badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
                badge.setTextColor(Color.WHITE);
                badge.setPadding(dp(10), dp(5), dp(10), dp(5));
                GradientDrawable g = new GradientDrawable(); g.setColor(0xB0000000); g.setCornerRadius(dp(10));
                badge.setBackground(g);
                FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
                lp.bottomMargin = dp(90);
                ((FrameLayout) act.findViewById(android.R.id.content)).addView(badge, lp);
                phone = "tw.richard.v15".equals(act.getPackageName()) || "tw.richard.v15.aec".equals(act.getPackageName());
                badge.setOnClickListener(v -> { if (phone) { ui.removeCallbacks(fold); ui.postDelayed(fold, 12000); if (!open) { open = true; paint(); return; } } sp.edit().putInt("mode", (mode() + 1) % 5).apply(); paint(); });
                badge.setOnLongClickListener(v -> { if (phone) { ui.removeCallbacks(fold); open = false; paint(); return true; } sp.edit().putBoolean("mini", !sp.getBoolean("mini", false)).apply(); paint(); return true; });
            }
            badge.bringToFront();
            String[] M = {"完整（AEC3＋神經網路）", "只有 AEC3", "不處理（原始聲音）", "原版（跟以前完全一樣）", "手機內建"};
            String s;
            if (!why.isEmpty() && !running) s = "回音消除不能用：" + why;
            else if (mode() == 3) s = "回音消除・原版（跟以前完全一樣）\n點一下換回回音消除・重新按語音鍵後生效";
            else if (running && (mode() == 4) != (recMode == 4)) s = "回音消除・" + M[mode()] + "\n重新按語音鍵後生效（點一下換）";
            else if (running && recMode == 4 && (phone || !sp.getBoolean("mini", false))) s = String.format(Locale.TAIWAN, "回音消除・手機內建（%s）（點一下換）\n麥克風 %.0f dB", hw, micDb);
            else if (!running) s = "回音消除・" + M[mode()] + "・還沒開麥克風（點一下換模式）";
            else if (!phone && sp.getBoolean("mini", false)) s = "回音消除・" + M[mode()];
            else s = String.format(Locale.TAIWAN, "回音消除・%s（點一下換）\n每 10 ms 處理 %.2f ms（AEC3 %.2f＋神經網路%d %.2f），佔一核 %.0f%%\n回音延遲 %s・等參考 %.0f ms・麥克風 %.0f dB%s → 送出 %.0f dB",
                    M[mode()], totMs, aecMs, net, dtMs, loadPct, lagMs < 0 ? "估算中" : String.format(Locale.TAIWAN, "%.0f ms", lagMs - LEAD / 16f), waitMs, micDb, clipping ? "（爆音）" : "", outDb);
            if (phone) {
                if (!open) s = "回音・" + (!why.isEmpty() && !running ? "不能用" : new String[]{"完整", "只AEC", "不處理", "原版", "內建"}[mode()]);
                place();
            }
            badge.setText(s);
        } catch (Exception e) { }
    }

    /** 手機：收起時放在最上排、星芒鍵右邊的空位；點開時放到最上排下面 */
    void place() {
        android.view.WindowInsets wi = badge.getRootWindowInsets();
        android.graphics.Insets a = wi == null ? android.graphics.Insets.NONE : wi.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) badge.getLayoutParams();
        int g = Gravity.TOP | (open ? Gravity.CENTER_HORIZONTAL : Gravity.LEFT), l = open ? 0 : a.left + dp(54), t = a.top + dp(open ? 58 : 12);
        if (lp.gravity == g && lp.leftMargin == l && lp.topMargin == t) return;
        lp.gravity = g; lp.leftMargin = l; lp.topMargin = t; lp.bottomMargin = 0;
        GradientDrawable d = new GradientDrawable(); d.setColor(open ? 0xD9000000 : 0x66000000); d.setCornerRadius(dp(10));
        // 收起時看起來小、按得到的範圍大（上下多 6dp）
        badge.setBackground(open ? d : new android.graphics.drawable.InsetDrawable(d, 0, dp(6), 0, dp(6)));
        badge.setTextSize(TypedValue.COMPLEX_UNIT_DIP, open ? 12 : 10);
        if (open) badge.setPadding(dp(12), dp(8), dp(12), dp(8)); else badge.setPadding(dp(6), dp(9), dp(6), dp(9));
        badge.setLayoutParams(lp);
    }

    int dp(int v) { return Math.round(v * act.getResources().getDisplayMetrics().density); }
}
