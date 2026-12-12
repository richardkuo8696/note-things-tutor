package tw.richard.notes;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;

import org.json.JSONObject;

import androidx.webkit.WebViewAssetLoader;

/**
 * Note Things 的 Android 外殼：兩個頁面各一個 WebView，網頁檔都包在 App 裡（assets），不靠任何網址。
 *  - 筆記：assets/notes（手寫筆記）
 *  - 學習：assets/tutor（語音家教＋Claude 代理人），第一次用到才建立
 * 三種畫面：notes（只有筆記）、tutor（只有學習）、split（並排：橫向左學習右筆記，直向上學習下筆記，分隔線可拖）。
 * 網頁用 NativeMode.go(mode) 切換；NativeMode.post(json) 把訊息送到另一個頁面的 window.__ntMsg(obj)。
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String NOTES = "https://" + HOST + "/assets/notes/index.html";
    static final String TUTOR = "https://" + HOST + "/assets/tutor/index.html";
    static final int PICK = 41, MIC = 42;
    WebViewAssetLoader loader;
    LinearLayout root;
    Grip grip;
    WebView notes, tutor;
    boolean notesReady, tutorReady;
    final ArrayList<String> toNotes = new ArrayList<>(), toTutor = new ArrayList<>();
    String mode = "notes";
    float ratio = 0.5f; // 並排時「學習」佔的比例
    ValueCallback<Uri[]> pending;
    PermissionRequest micReq;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        WebView.setWebContentsDebuggingEnabled(false);
        loader = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        root = new LinearLayout(this);
        root.setBackgroundColor(Color.BLACK);
        grip = new Grip();
        root.addView(grip);
        setContentView(root);
        ratio = Math.max(0.28f, Math.min(0.72f, prefs().getFloat("ratio", 0.5f)));
        show(prefs().getString("mode", "notes"));
    }

    SharedPreferences prefs() { return getSharedPreferences("notethings", MODE_PRIVATE); }

    int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    WebView ensure(boolean t) {
        if (t) {
            if (tutor == null) { tutor = make("tutor"); root.addView(tutor, 0); tutor.setVisibility(View.GONE); tutor.loadUrl(TUTOR + tutorKey()); }
            return tutor;
        }
        if (notes == null) { notes = make("notes"); root.addView(notes); notes.setVisibility(View.GONE); notes.loadUrl(NOTES); }
        return notes;
    }

    /** 切換畫面：需要時才建立那一邊的 WebView，沒顯示的一邊只是藏起來（狀態都留著）。 */
    void show(String m) {
        mode = "tutor".equals(m) ? "tutor" : "split".equals(m) ? "split" : "notes";
        boolean t = !"notes".equals(mode), n = !"tutor".equals(mode);
        if (t) ensure(true);
        if (n) ensure(false);
        arrange();
        (n ? notes : tutor).requestFocus();
        getWindow().setStatusBarColor(Color.parseColor(t ? "#000000" : "#12346E"));
        getWindow().setNavigationBarColor(Color.parseColor("tutor".equals(mode) ? "#000000" : "#FFFFFF"));
        if (t) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        prefs().edit().putString("mode", mode).apply();
        tell(notes);
        tell(tutor);
    }

    void tell(WebView w) { if (w != null) w.evaluateJavascript("window.__ntMode&&window.__ntMode('" + mode + "')", null); }

    /** 依目前模式排版。並排：橫向＝左學習右筆記，直向＝上學習下筆記。 */
    void arrange() {
        boolean split = "split".equals(mode);
        boolean land = getResources().getConfiguration().orientation != Configuration.ORIENTATION_PORTRAIT;
        root.setOrientation(land ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        int M = LinearLayout.LayoutParams.MATCH_PARENT;
        if (tutor != null) {
            tutor.setVisibility("notes".equals(mode) ? View.GONE : View.VISIBLE);
            tutor.setLayoutParams(split ? new LinearLayout.LayoutParams(land ? 0 : M, land ? M : 0, ratio) : new LinearLayout.LayoutParams(M, M));
        }
        if (notes != null) {
            notes.setVisibility("tutor".equals(mode) ? View.GONE : View.VISIBLE);
            notes.setLayoutParams(split ? new LinearLayout.LayoutParams(land ? 0 : M, land ? M : 0, 1f - ratio) : new LinearLayout.LayoutParams(M, M));
        }
        grip.land = land;
        grip.setTranslationX(0);
        grip.setTranslationY(0);
        grip.setVisibility(split ? View.VISIBLE : View.GONE);
        grip.setLayoutParams(new LinearLayout.LayoutParams(land ? dp(14) : M, land ? M : dp(14)));
        root.requestLayout();
    }

    @Override
    public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); arrange(); }

    /** 並排時中間的分隔線：拖曳調整比例（放手才重新排版，拖的時候不卡）；拖到邊緣＝收起那一邊。 */
    class Grip extends View {
        boolean land = true, drag;
        float start, off;
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);

        Grip() { super(MainActivity.this); setBackgroundColor(Color.parseColor("#0B1030")); setElevation(dp(8)); }

        @Override
        protected void onDraw(Canvas c) {
            p.setColor(drag ? Color.parseColor("#7FD8FF") : Color.parseColor("#5B6699"));
            float w = getWidth(), h = getHeight(), t = dp(4), len = dp(44);
            if (land) c.drawRoundRect((w - t) / 2, (h - len) / 2, (w + t) / 2, (h + len) / 2, t, t, p);
            else c.drawRoundRect((w - len) / 2, (h - t) / 2, (w + len) / 2, (h + t) / 2, t, t, p);
        }

        @Override
        public boolean onTouchEvent(MotionEvent e) {
            float pos = land ? e.getRawX() : e.getRawY();
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN: drag = true; start = pos; off = 0; invalidate(); getParent().requestDisallowInterceptTouchEvent(true); return true;
                case MotionEvent.ACTION_MOVE: off = pos - start; if (land) setTranslationX(off); else setTranslationY(off); return true;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL: {
                    drag = false; invalidate();
                    float total = land ? root.getWidth() : root.getHeight();
                    float r = total > 0 ? ratio + off / total : ratio;
                    if (Math.abs(off) < dp(6)) { arrange(); return true; }
                    if (r < 0.14f) show("notes");
                    else if (r > 0.86f) show("tutor");
                    else { ratio = Math.max(0.28f, Math.min(0.72f, r)); prefs().edit().putFloat("ratio", ratio).apply(); arrange(); }
                    return true;
                }
            }
            return super.onTouchEvent(e);
        }
    }

    /** 把訊息送到另一個頁面；那一邊還沒建立就先建立（藏著），載入好再送。 */
    void deliver(boolean toT, String json) {
        WebView w = ensure(toT);
        ArrayList<String> q = toT ? toTutor : toNotes;
        if (toT ? tutorReady : notesReady) w.evaluateJavascript("window.__ntMsg&&window.__ntMsg(" + JSONObject.quote(json) + ")", null);
        else if (q.size() < 50) q.add(json);
    }

    void flush(boolean t) {
        WebView w = t ? tutor : notes;
        ArrayList<String> q = t ? toTutor : toNotes;
        if (w == null) return;
        for (String j : q) w.evaluateJavascript("window.__ntMsg&&window.__ntMsg(" + JSONObject.quote(j) + ")", null);
        q.clear();
        tell(w);
    }

    /** 學習資料的解鎖鑰匙：簽章前才放進 assets/tutor/key.txt（不進公開 repo）；沒有就照網頁原本的解鎖畫面。 */
    String tutorKey() {
        try (InputStream in = getAssets().open("tutor/key.txt")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] buf = new byte[256];
            int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            String k = o.toString("UTF-8").trim();
            return k.matches("[\\w-]{8,}") ? "#k=" + k : "";
        } catch (Exception e) { return ""; }
    }

    WebView make(String who) {
        WebView web = new WebView(this);
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " NotesApp/1 NoteThings/2");
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "NativeDL");
        web.addJavascriptInterface(new Mode("tutor".equals(who)), "NativeMode");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pending != null) pending.onReceiveValue(null);
                pending = cb;
                try {
                    Intent i = p.createIntent();
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    startActivityForResult(Intent.createChooser(i, "選擇檔案"), PICK);
                } catch (Exception e) { pending = null; return false; }
                return true;
            }

            /* 麥克風：只給 App 自己的頁面；Android 的權限只會問一次。 */
            @Override
            public void onPermissionRequest(PermissionRequest req) {
                runOnUiThread(() -> {
                    boolean audio = false;
                    for (String r : req.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) audio = true;
                    if (!audio || req.getOrigin() == null || !HOST.equals(req.getOrigin().getHost())) { req.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    } else {
                        if (micReq != null) micReq.deny();
                        micReq = req;
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC);
                    }
                });
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest req) { if (micReq == req) micReq = null; }
        });
        return web;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code != MIC) { super.onRequestPermissionsResult(code, perms, res); return; }
        PermissionRequest r = micReq;
        micReq = null;
        if (r == null) return;
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else {
            r.deny();
            Toast.makeText(this, "沒有麥克風權限：到 設定 → 應用程式 → Note Things → 權限 開啟", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req != PICK || pending == null) { super.onActivityResult(req, res, data); return; }
        Uri[] out = null;
        if (res == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                out = new Uri[n];
                for (int k = 0; k < n; k++) out[k] = data.getClipData().getItemAt(k).getUri();
            } else if (data.getData() != null) out = new Uri[]{data.getData()};
        }
        pending.onReceiveValue(out);
        pending = null;
    }

    /* S Pen 側鍵：把按鍵狀態轉給筆記網頁（window.__nqSpen(按下, 碰到螢幕)），原本的事件照常傳下去。 */
    int spenBtn = 0;

    void spen(MotionEvent ev, boolean touch) {
        if (notes == null || "tutor".equals(mode) || ev.getPointerCount() < 1) return;
        int tt = ev.getToolType(0);
        if (tt != MotionEvent.TOOL_TYPE_STYLUS && tt != MotionEvent.TOOL_TYPE_ERASER) return;
        int b = ev.getButtonState() & (MotionEvent.BUTTON_STYLUS_PRIMARY | MotionEvent.BUTTON_STYLUS_SECONDARY | MotionEvent.BUTTON_SECONDARY);
        int on = b != 0 ? 1 : 0;
        if (on == spenBtn) return;
        spenBtn = on;
        int a = ev.getActionMasked();
        boolean down = touch && a != MotionEvent.ACTION_UP && a != MotionEvent.ACTION_CANCEL;
        notes.evaluateJavascript("window.__nqSpen&&window.__nqSpen(" + on + "," + (down ? 1 : 0) + ")", null);
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) { spen(ev, true); return super.dispatchTouchEvent(ev); }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent ev) { spen(ev, false); return super.dispatchGenericMotionEvent(ev); }

    @Override
    public void onBackPressed() {
        WebView cur = "tutor".equals(mode) ? tutor : notes;
        if (!"split".equals(mode) && cur != null && cur.canGoBack()) cur.goBack();
        else if (!"notes".equals(mode)) show("notes");
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (notes != null) notes.destroy();
        if (tutor != null) tutor.destroy();
        super.onDestroy();
    }

    /** 網頁用：切換畫面、兩個頁面互傳訊息。每個 WebView 各有一個（知道自己是哪一邊）。 */
    class Mode {
        final boolean isTutor;

        Mode(boolean t) { isTutor = t; }

        @JavascriptInterface
        public void go(String m) { runOnUiThread(() -> show(m)); }

        @JavascriptInterface
        public String current() { return mode; }

        @JavascriptInterface
        public void post(String json) { runOnUiThread(() -> deliver(!isTutor, json)); }

        @JavascriptInterface
        public void ready(String who) { runOnUiThread(() -> { if (isTutor) tutorReady = true; else notesReady = true; flush(isTutor); }); }

        @JavascriptInterface
        public boolean hasTutor() { return tutor != null && tutorReady; }
    }

    /** 網頁的「下載」（備份、PDF）存到「下載」資料夾。 */
    class Bridge {
        @JavascriptInterface
        public boolean save(String b64, String name, String mime) {
            try {
                byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                cv.put(MediaStore.Downloads.MIME_TYPE, mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (u == null) return false;
                try (OutputStream os = getContentResolver().openOutputStream(u)) { os.write(bytes); }
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "已存到「下載」：" + name, Toast.LENGTH_LONG).show());
                return true;
            } catch (Exception e) { return false; }
        }
    }
}
