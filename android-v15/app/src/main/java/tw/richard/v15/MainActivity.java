package tw.richard.v15;

import android.Manifest;
import android.app.Activity;
import android.print.PrintManager;
import android.print.PrintAttributes;
import android.content.Context;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.RoundedCorner;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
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

import androidx.webkit.WebViewAssetLoader;

/** Note Things 1.5 測試版的 Android 外殼：網頁（repo 的 v15.html）包在 App 裡離線載入，只有 AI 連線需要網路。直式橫式都可以。 */
public class MainActivity extends Activity {
    static final String HOME = "https://appassets.androidplatform.net/assets/index.html";
    static final int MIC = 7;
    static final int PICK = 9;
    ValueCallback<Uri[]> fileCb;
    Uri camUri;
    WebView web;
    FrameLayout root;
    PermissionRequest waiting;
    String insetJs = "";

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#05070b"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#05070b"));
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        getWindow().setDecorFitsSystemWindows(false);
        /* 畫面鋪滿整個螢幕（含狀態列與導覽列底下），光暈才能貼著螢幕邊緣與圓角；
           系統列、瀏海的寬度和螢幕圓角半徑交給網頁，由網頁把按鈕和動畫往內縮。只有鍵盤出現時才把底部內縮。 */
        root.setOnApplyWindowInsetsListener((v, i) -> {
            Insets a = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets k = i.getInsets(WindowInsets.Type.ime());
            v.setPadding(0, 0, 0, k.bottom);
            float d = getResources().getDisplayMetrics().density;
            int rad = 0;
            if (Build.VERSION.SDK_INT >= 31) {
                for (int pos : new int[]{RoundedCorner.POSITION_TOP_LEFT, RoundedCorner.POSITION_TOP_RIGHT, RoundedCorner.POSITION_BOTTOM_LEFT, RoundedCorner.POSITION_BOTTOM_RIGHT}) {
                    RoundedCorner c = i.getRoundedCorner(pos);
                    if (c != null) rad = Math.max(rad, c.getRadius());
                }
            }
            insetJs = "window.__pkInsets&&window.__pkInsets(" + (a.top / d) + "," + (a.right / d) + "," + ((k.bottom > 0 ? 0 : a.bottom) / d) + "," + (a.left / d) + "," + (k.bottom > 0 ? 0 : rad / d) + "," + (Build.VERSION.SDK_INT >= 31 ? 1 : 0) + ")";
            web.evaluateJavascript(insetJs, null);
            return WindowInsets.CONSUMED;
        });
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " NoteThingsV15/1");
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "NativePocket");
        web.addJavascriptInterface(new PrintBridge(), "NativeNotes");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return loader.shouldInterceptRequest(r.getUrl()); }
            @Override
            public void onPageFinished(WebView v, String url) { if (!insetJs.isEmpty()) v.evaluateJavascript(insetJs, null); }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /* 拍照與上傳：網頁的「拍照」直接開相機；「相簿／檔案」開選擇器（裡面也可以選相機）。
               照片用 MediaStore 存到「圖片／Note Things」，不需要相機或儲存權限。 */
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                dropCam();
                boolean img = false;
                String[] acc = p.getAcceptTypes();
                if (acc == null || acc.length == 0) img = true;
                else for (String t : acc) if (t == null || t.isEmpty() || t.startsWith("image") || t.equals("*/*")) img = true;
                Intent cam = null;
                if (img) {
                    try {
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.Images.Media.DISPLAY_NAME, "NoteThings_" + System.currentTimeMillis() + ".jpg");
                        cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                        cv.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Note Things");
                        camUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                        if (camUri != null) {
                            cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                            cam.putExtra(MediaStore.EXTRA_OUTPUT, camUri);
                            cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        }
                    } catch (Exception e) { cam = null; dropCam(); }
                }
                Intent go;
                if (p.isCaptureEnabled() && cam != null) go = cam;
                else {
                    Intent pick = p.createIntent();
                    pick.addCategory(Intent.CATEGORY_OPENABLE);
                    pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    go = Intent.createChooser(pick, "選擇照片或檔案");
                    if (cam != null) go.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
                }
                try { startActivityForResult(go, PICK); }
                catch (Exception e) { fileCb = null; dropCam(); cb.onReceiveValue(null); }
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest req) {
                runOnUiThread(() -> {
                    boolean mic = false;
                    for (String r : req.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) mic = true;
                    if (!mic) { req.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    } else {
                        if (waiting != null) waiting.deny();
                        waiting = req;
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC);
                    }
                });
            }
        });
        if (b != null) web.restoreState(b); else web.loadUrl(HOME);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] res) {
        if (code != MIC || waiting == null) return;
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) waiting.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else waiting.deny();
        waiting = null;
    }

    @Override
    protected void onActivityResult(int code, int res, Intent data) {
        if (code != PICK) { super.onActivityResult(code, res, data); return; }
        if (fileCb == null) { dropCam(); return; }
        Uri[] out = null;
        if (res == RESULT_OK) {
            ClipData c = data == null ? null : data.getClipData();
            if (c != null && c.getItemCount() > 0) {
                out = new Uri[c.getItemCount()];
                for (int i = 0; i < out.length; i++) out[i] = c.getItemAt(i).getUri();
                dropCam();
            } else if (data != null && data.getData() != null) {
                out = new Uri[]{data.getData()};
                dropCam();
            } else if (camUri != null) {
                out = new Uri[]{camUri};
                camUri = null;
            }
        } else dropCam();
        fileCb.onReceiveValue(out);
        fileCb = null;
    }

    /** 相機沒拍（取消或改選檔案）就把預先建好的空白照片刪掉 */
    void dropCam() {
        if (camUri == null) return;
        try { getContentResolver().delete(camUri, null, null); } catch (Exception e) { }
        camUri = null;
    }

    @Override
    protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }

    @Override
    public void onBackPressed() {
        /* 返回鍵：先讓網頁關掉設定或打字列；沒有東西可關才離開 */
        web.evaluateJavascript("(window.__pkBack&&window.__pkBack())?1:0", v -> { if (!"1".equals(v)) moveTaskToBack(true); });
    }

    class Bridge {
        /** 輕微觸感回饋：tap＝按鍵輕點；on／done＝確認（跟著系統觸感設定） */
        @JavascriptInterface
        public void haptic(String k) {
            runOnUiThread(() -> {
                int c = HapticFeedbackConstants.KEYBOARD_TAP;
                if (!"tap".equals(k)) c = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.CONTEXT_CLICK;
                web.performHapticFeedback(c);
            });
        }
        /** 語音進行中不讓螢幕熄掉 */
        @JavascriptInterface
        public void awake(boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }
        /** 系統列底色與圖示深淺跟著主題 */
        @JavascriptInterface
        public void theme(String hex, boolean dark) {
            runOnUiThread(() -> {
                try { int c = Color.parseColor(hex); root.setBackgroundColor(c); web.setBackgroundColor(c); } catch (Exception e) { }
                WindowInsetsController w = getWindow().getInsetsController();
                if (w != null) { int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; w.setSystemBarsAppearance(dark ? 0 : m, m); }
            });
        }
    }

    /** 存成 PDF：WebView 不支援 window.print()，網頁把整理好的 HTML 交給這裡，用 Android 列印（可選「另存為 PDF」） */
    WebView printWeb;
    class PrintBridge {
        @JavascriptInterface
        public void printHtml(final String html, final String name) {
            runOnUiThread(() -> {
                try {
                    final WebView pw = new WebView(MainActivity.this); printWeb = pw;
                    pw.getSettings().setJavaScriptEnabled(true);
                    pw.setWebViewClient(new WebViewClient() {
                        boolean done = false;
                        @Override public void onPageFinished(WebView v, String u) {
                            if (done) return; done = true;
                            v.postDelayed(() -> {
                                try {
                                    String n = (name == null || name.isEmpty()) ? "NoteThings" : name;
                                    PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                    pm.print(n, v.createPrintDocumentAdapter(n), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                                } catch (Exception e) { }
                            }, 600);
                        }
                    });
                    pw.loadDataWithBaseURL("https://appassets.androidplatform.net/", html, "text/html", "utf-8", null);
                } catch (Exception e) { }
            });
        }
    }
}
