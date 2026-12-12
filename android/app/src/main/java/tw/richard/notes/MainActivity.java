package tw.richard.notes;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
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
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

import androidx.webkit.WebViewAssetLoader;

/**
 * Note Things 的 Android 外殼：兩個模式各一個 WebView，網頁檔都包在 App 裡（assets），不靠任何網址。
 *  - 筆記：assets/notes（手寫筆記）
 *  - 學習：assets/tutor（語音家教），第一次切過去才建立
 * 切換只是顯示／隱藏，兩邊的狀態都留著。網頁用 NativeMode.go('notes'|'tutor') 切換。
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String NOTES = "https://" + HOST + "/assets/notes/index.html";
    static final String TUTOR = "https://" + HOST + "/assets/tutor/index.html";
    static final int PICK = 41, MIC = 42;
    WebViewAssetLoader loader;
    FrameLayout root;
    WebView notes, tutor;
    String mode = "notes";
    ValueCallback<Uri[]> pending;
    PermissionRequest micReq;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        WebView.setWebContentsDebuggingEnabled(false);
        loader = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        root = new FrameLayout(this);
        setContentView(root);
        show(prefs().getString("mode", "notes"));
    }

    SharedPreferences prefs() { return getSharedPreferences("notethings", MODE_PRIVATE); }

    /** 切換模式：需要時才建立那一邊的 WebView，另一邊只是藏起來。 */
    void show(String m) {
        boolean t = "tutor".equals(m);
        mode = t ? "tutor" : "notes";
        if (t && tutor == null) { tutor = make(); tutor.loadUrl(TUTOR + tutorKey()); }
        if (!t && notes == null) { notes = make(); notes.loadUrl(NOTES); }
        if (notes != null) notes.setVisibility(t ? View.GONE : View.VISIBLE);
        if (tutor != null) tutor.setVisibility(t ? View.VISIBLE : View.GONE);
        WebView cur = t ? tutor : notes;
        cur.requestFocus();
        getWindow().setStatusBarColor(Color.parseColor(t ? "#000000" : "#12346E"));
        getWindow().setNavigationBarColor(Color.parseColor(t ? "#000000" : "#FFFFFF"));
        if (t) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        prefs().edit().putString("mode", mode).apply();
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

    WebView make() {
        WebView web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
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
        web.addJavascriptInterface(new Mode(), "NativeMode");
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
        if (notes == null || !"notes".equals(mode) || ev.getPointerCount() < 1) return;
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
        if (cur != null && cur.canGoBack()) cur.goBack();
        else if ("tutor".equals(mode)) show("notes");
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (notes != null) notes.destroy();
        if (tutor != null) tutor.destroy();
        super.onDestroy();
    }

    /** 網頁切換模式用。 */
    class Mode {
        @JavascriptInterface
        public void go(String m) { runOnUiThread(() -> show(m)); }

        @JavascriptInterface
        public String current() { return mode; }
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
