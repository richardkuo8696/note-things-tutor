package tw.richard.pocket;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.webkit.WebViewAssetLoader;

/** 口袋家教的 Android 外殼：網頁（repo 的 m/）包在 App 裡離線載入，只有 AI 連線需要網路。直式橫式都可以。 */
public class MainActivity extends Activity {
    static final String HOME = "https://appassets.androidplatform.net/assets/m/index.html";
    static final int MIC = 7;
    WebView web;
    FrameLayout root;
    PermissionRequest waiting;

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
        /* targetSdk 35 會畫到狀態列底下：把內容內縮到系統列、瀏海、鍵盤之內 */
        root.setOnApplyWindowInsetsListener((v, i) -> {
            Insets a = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(a.left, a.top, a.right, a.bottom);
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
        s.setUserAgentString(s.getUserAgentString() + " PocketTutor/1");
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "NativePocket");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return loader.shouldInterceptRequest(r.getUrl()); }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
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
    protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }

    @Override
    public void onBackPressed() {
        /* 返回鍵：先讓網頁關掉設定或打字列；沒有東西可關才離開 */
        web.evaluateJavascript("(window.__pkBack&&window.__pkBack())?1:0", v -> { if (!"1".equals(v)) moveTaskToBack(true); });
    }

    class Bridge {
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
}
