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
import android.view.WindowInsetsAnimation;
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

/** Note Things 1.5 手機 App 外殼，含 window.NativeAgent（提醒、通知、桌面小工具、鬧鐘、行事曆、分享）。
 *  原本的說明：Note Things 1.5 測試版的 Android 外殼：網頁（repo 的 v15.html）包在 App 裡離線載入，只有 AI 連線需要網路。直式橫式都可以。 */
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
    boolean imeAnim = false;
    int navB = 0, lastIme = -1;
    void sendIme(int px) {
        if (px == lastIme || web == null) return;
        lastIme = px;
        float d = getResources().getDisplayMetrics().density;
        web.evaluateJavascript("window.__pkIme&&window.__pkIme(" + (px / d) + ")", null);
    }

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
            /* 12/15：鍵盤出現時不再把整個網頁縮短（打字列會一下跳上去、畫板重排），改成把鍵盤高度交給網頁，網頁用 translate 跟著滑 */
            if (!imeAnim) sendIme(Math.max(0, k.bottom - a.bottom));
            navB = a.bottom;
            float d = getResources().getDisplayMetrics().density;
            int rad = 0;
            if (Build.VERSION.SDK_INT >= 31) {
                for (int pos : new int[]{RoundedCorner.POSITION_TOP_LEFT, RoundedCorner.POSITION_TOP_RIGHT, RoundedCorner.POSITION_BOTTOM_LEFT, RoundedCorner.POSITION_BOTTOM_RIGHT}) {
                    RoundedCorner c = i.getRoundedCorner(pos);
                    if (c != null) rad = Math.max(rad, c.getRadius());
                }
            }
            insetJs = "window.__pkInsets&&window.__pkInsets(" + (a.top / d) + "," + (a.right / d) + "," + (a.bottom / d) + "," + (a.left / d) + "," + (rad / d) + "," + (Build.VERSION.SDK_INT >= 31 ? 1 : 0) + ")";
            web.evaluateJavascript(insetJs, null);
            return WindowInsets.CONSUMED;
        });
        /* 鍵盤滑出／收起的每一格都回報高度，網頁的打字列和鍵盤同步移動 */
        root.setWindowInsetsAnimationCallback(new WindowInsetsAnimation.Callback(WindowInsetsAnimation.Callback.DISPATCH_MODE_STOP) {
            @Override public void onPrepare(WindowInsetsAnimation an) { if ((an.getTypeMask() & WindowInsets.Type.ime()) != 0) imeAnim = true; }
            @Override public WindowInsets onProgress(WindowInsets ins, java.util.List<WindowInsetsAnimation> list) {
                if (imeAnim) sendIme(Math.max(0, ins.getInsets(WindowInsets.Type.ime()).bottom - navB));
                return ins;
            }
            @Override public void onEnd(WindowInsetsAnimation an) {
                if ((an.getTypeMask() & WindowInsets.Type.ime()) != 0) {
                    imeAnim = false;
                    WindowInsets ri = root.getRootWindowInsets();
                    if (ri != null) sendIme(Math.max(0, ri.getInsets(WindowInsets.Type.ime()).bottom - navB));
                }
            }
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
        s.setUserAgentString(s.getUserAgentString() + " NoteThingsV15/1 NoteThingsAgent/1");
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "NativePocket");
        web.addJavascriptInterface(new PrintBridge(), "NativeNotes");
        web.addJavascriptInterface(new AgentBridge(), "NativeAgent");
        web.addJavascriptInterface(new NTAuth(this, web), "NTAuth");
        take(getIntent());
        askFirst();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return loader.shouldInterceptRequest(r.getUrl()); }
            @Override
            public void onPageFinished(WebView v, String url) { if (!insetJs.isEmpty()) v.evaluateJavascript(insetJs, null); loaded = true; v.postDelayed(MainActivity.this::flush, 1200); }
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
        if (code == FIRST) { exactAlarm(); if (waiting != null && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { waiting.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE}); waiting = null; } return; }
        if (code != MIC || waiting == null) return;
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) waiting.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else waiting.deny();
        waiting = null;
    }

    @Override
    protected void onActivityResult(int code, int res, Intent data) {
        if (NTAuth.handle(code, res, data)) return;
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

    /* ---------- 助理：從小工具、通知、捷徑、快速設定打開時，請網頁做對應的事 ---------- */
    boolean loaded = false;
    String wantWhat = null, wantId = null;
    static final int NOTIF = 8, LOC = 10, FIRST = 12;

    /** 第一次打開就把助理要用的權限一次問完（通知、麥克風、大概位置）；精準鬧鐘要到設定頁開，只帶他去一次 */
    void askFirst() {
        android.content.SharedPreferences sp = Agent.sp(this);
        if (sp.getBoolean("asked", false)) return;
        sp.edit().putBoolean("asked", true).apply();
        java.util.ArrayList<String> need = new java.util.ArrayList<>();
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.POST_NOTIFICATIONS);
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.RECORD_AUDIO);
        if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), FIRST);
        else exactAlarm();
    }

    void exactAlarm() {
        if (Build.VERSION.SDK_INT < 31) return;
        android.app.AlarmManager am = getSystemService(android.app.AlarmManager.class);
        if (am == null || am.canScheduleExactAlarms()) return;
        startSafe(new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
    }

    void take(Intent i) {
        if (i == null) return;
        String w = i.getStringExtra("what");
        if (w == null && i.getAction() != null && i.getAction().startsWith("tw.richard.v15.OPEN.")) w = i.getAction().substring("tw.richard.v15.OPEN.".length());
        if (w != null) { wantWhat = w; wantId = i.getStringExtra("id"); }
    }

    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); take(i); if (loaded) web.postDelayed(this::flush, 300); }

    @Override
    protected void onResume() { super.onResume(); if (loaded) web.postDelayed(this::flush, 300); }

    /** 通知上按了「完成」的事交給網頁標成完成；再處理打開的目的 */
    void flush() {
        String done = Agent.sp(this).getString("done", "");
        if (!done.isEmpty()) {
            Agent.sp(this).edit().putString("done", "").apply();
            web.evaluateJavascript("window.__agentNativeDone&&window.__agentNativeDone(" + org.json.JSONObject.quote(done) + ")", null);
        }
        if (wantWhat == null) return;
        String js = "window.__agentOpen&&window.__agentOpen(" + org.json.JSONObject.quote(wantWhat) + "," + (wantId == null ? "null" : org.json.JSONObject.quote(wantId)) + ")";
        wantWhat = null; wantId = null;
        web.evaluateJavascript(js, null);
    }

    void startSafe(Intent i) { try { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(i); } catch (Exception e) { } }

    class AgentBridge {
        @JavascriptInterface
        public void schedule(String id, double at, String title, String body) {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIF));
            Agent.schedule(MainActivity.this, id, (long) at, title, body);
        }
        @JavascriptInterface
        public void cancel(String id) { Agent.cancel(MainActivity.this, id); }
        /** App 開著但在背景時的立即通知（網頁的計時器觸發） */
        @JavascriptInterface
        public void notify(String id, String title, String body) { AlarmReceiver.notify(MainActivity.this, id == null || id.isEmpty() ? "now" : id, title, body); }
        @JavascriptInterface
        public void widget(String json) { Agent.widget(MainActivity.this, json); }
        /** 鬧鐘、計時器：交給系統的時鐘 App（不用另外要權限，關掉 App 也會響） */
        @JavascriptInterface
        public void setAlarm(int h, int m, String label) {
            startSafe(new Intent(android.provider.AlarmClock.ACTION_SET_ALARM).putExtra(android.provider.AlarmClock.EXTRA_HOUR, h).putExtra(android.provider.AlarmClock.EXTRA_MINUTES, m)
                    .putExtra(android.provider.AlarmClock.EXTRA_MESSAGE, label).putExtra(android.provider.AlarmClock.EXTRA_SKIP_UI, true));
        }
        @JavascriptInterface
        public void setTimer(int sec, String label) {
            startSafe(new Intent(android.provider.AlarmClock.ACTION_SET_TIMER).putExtra(android.provider.AlarmClock.EXTRA_LENGTH, sec)
                    .putExtra(android.provider.AlarmClock.EXTRA_MESSAGE, label).putExtra(android.provider.AlarmClock.EXTRA_SKIP_UI, true));
        }
        /** 加進手機行事曆：打開行事曆 App 的新增畫面（他自己按儲存，不需要讀寫行事曆權限） */
        @JavascriptInterface
        public void calendar(String json) {
            try {
                org.json.JSONObject j = new org.json.JSONObject(json);
                Intent i = new Intent(Intent.ACTION_INSERT).setData(android.provider.CalendarContract.Events.CONTENT_URI)
                        .putExtra(android.provider.CalendarContract.Events.TITLE, j.optString("title"))
                        .putExtra(android.provider.CalendarContract.EXTRA_EVENT_BEGIN_TIME, j.optLong("begin"))
                        .putExtra(android.provider.CalendarContract.EXTRA_EVENT_END_TIME, j.optLong("end"))
                        .putExtra(android.provider.CalendarContract.Events.EVENT_LOCATION, j.optString("place"));
                startSafe(i);
            } catch (Exception e) { }
        }
        @JavascriptInterface
        public void share(String text) { startSafe(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "分享")); }
        /** 寄信：只打開郵件 App 的草稿，由他自己按寄出 */
        @JavascriptInterface
        public void mail(String json) {
            try {
                org.json.JSONObject j = new org.json.JSONObject(json);
                Intent i = new Intent(Intent.ACTION_SENDTO).setData(Uri.parse("mailto:" + Uri.encode(j.optString("to"))))
                        .putExtra(Intent.EXTRA_SUBJECT, j.optString("subject")).putExtra(Intent.EXTRA_TEXT, j.optString("body"));
                if (!j.optString("to").isEmpty()) i.putExtra(Intent.EXTRA_EMAIL, new String[]{j.optString("to")});
                startSafe(i);
            } catch (Exception e) { }
        }
        /** 導航：打開地圖 App */
        @JavascriptInterface
        public void maps(String json) {
            try {
                org.json.JSONObject j = new org.json.JSONObject(json);
                String mode = j.optString("mode");
                String m = "walk".equals(mode) ? "w" : "drive".equals(mode) ? "d" : "bike".equals(mode) ? "b" : "";
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=" + Uri.encode(j.optString("to")) + (m.isEmpty() ? "" : "&mode=" + m)));
                if (i.resolveActivity(getPackageManager()) == null) i = new Intent(Intent.ACTION_VIEW, Uri.parse(j.optString("url")));
                startSafe(i);
            } catch (Exception e) { }
        }
        /** 大概位置（天氣用）：有權限就回最後已知位置；沒有就跟他要一次權限，這次回 null */
        @JavascriptInterface
        public String location() {
            if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION}, LOC));
                return null;
            }
            try {
                android.location.LocationManager lm = getSystemService(android.location.LocationManager.class);
                android.location.Location best = null;
                for (String p : lm.getProviders(true)) {
                    android.location.Location l = lm.getLastKnownLocation(p);
                    if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
                }
                if (best == null) return null;
                return "{\"lat\":" + best.getLatitude() + ",\"lon\":" + best.getLongitude() + "}";
            } catch (Exception e) { return null; }
        }
        @JavascriptInterface
        public String version() { return "1"; }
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
        /** 12/15 Richard：無語音模式只能直拿（鎖直向）；語音模式可以橫拿 */
        @JavascriptInterface
        public void orient(boolean portrait) {
            runOnUiThread(() -> setRequestedOrientation(portrait ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_USER));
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
