package tw.richard.notes;

import android.Manifest;
import android.app.Activity;
import android.print.PrintManager;
import android.print.PrintAttributes;
import android.content.Context;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.graphics.Color;
import android.graphics.Paint;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.animation.Interpolator;
import android.view.animation.PathInterpolator;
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
import android.widget.LinearLayout;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;

import org.json.JSONObject;

import androidx.webkit.WebViewAssetLoader;

/**
 * Note Things 的 Android 外殼：網頁檔都包在 App 裡（assets），不靠任何網址。
 *  - 主畫面：assets/home（只有「學習模式」「筆記模式」兩個選擇）
 *  - 筆記：assets/notes（手寫筆記）
 *  - 學習：assets/tutor（語音家教＋Claude 代理人）
 * 四種畫面：home、notes、tutor、split（並排：橫向右撇子左學習右筆記、左撇子相反，直向上學習下筆記，中間的把手可拖）。
 * 筆記與學習用到才建立；主畫面顯示後會先在背景準備上次用的那一邊，點進去不用等。
 * 網頁用 NativeMode.go(mode) 切換；NativeMode.post(json) 把訊息送到另一個頁面的 window.__ntMsg(obj)。
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/assets/home/index.html";
    static final String NOTES = "https://" + HOST + "/assets/notes/index.html";
    static final String TUTOR = "https://" + HOST + "/assets/tutor/index.html";
    static final float[] SNAP = {1f / 3f, 0.5f, 2f / 3f};
    static final int PICK = 41, MIC = 42;
    /* 過渡動態：和網頁同一組曲線（ui-polish 的 --ez、--ez-io）與時間（--t-base 0.3 秒） */
    static final Interpolator EZ = new PathInterpolator(.22f, 1f, .36f, 1f), EZ_IO = new PathInterpolator(.65f, 0f, .35f, 1f);
    static final long T_BASE = 300;
    WebViewAssetLoader loader;
    FrameLayout root;
    LinearLayout row;
    View bar;
    Handle handle;
    WebView home, notes, tutor;
    boolean notesReady, tutorReady, enterNotes, warmed;
    final ArrayList<String> toNotes = new ArrayList<>(), toTutor = new ArrayList<>();
    String mode = "home";
    float ratio = 0.5f; // 並排時「學習」佔的比例
    ValueCallback<Uri[]> pending;
    PermissionRequest micReq;

    /* 深色／淺色：使用者在 App 裡選（預設深色），存在偏好設定。網頁用 NativeMode.themeNow() 讀、NativeMode.theme(t) 改。
       Android 12 以上會把整個 App 設成那個模式並重建畫面，筆記頁（跟著系統深淺色）才會一起換。 */
    boolean createdNight;

    String theme() { return "light".equals(prefs().getString("theme", "dark")) ? "light" : "dark"; }

    boolean dark() { return !"light".equals(theme()); }

    boolean nightNow() { return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }

    void applyNight() {
        if (Build.VERSION.SDK_INT < 31) return;
        try {
            android.app.UiModeManager um = (android.app.UiModeManager) getSystemService(UI_MODE_SERVICE);
            if (um != null) um.setApplicationNightMode(dark() ? android.app.UiModeManager.MODE_NIGHT_YES : android.app.UiModeManager.MODE_NIGHT_NO);
        } catch (Exception e) { }
    }

    /** 外殼邊緣（狀態列、導覽列底下）的底色與圖示深淺，跟著目前畫面。 */
    void edges() {
        String edge = bgHex();
        boolean lightBg = !edgeDark();
        root.setBackgroundColor(Color.parseColor(edge));
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController wc = getWindow().getInsetsController();
            int m = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (wc != null) wc.setSystemBarsAppearance(lightBg ? m : 0, m);
        } else {
            View d = getWindow().getDecorView();
            int f = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility(lightBg ? d.getSystemUiVisibility() | f : d.getSystemUiVisibility() & ~f);
        }
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        createdNight = nightNow();
        applyNight();
        WebView.setWebContentsDebuggingEnabled(false);
        web = new WebUpdate(this); // 有下載好的新版網頁就用新版，沒有就用 APK 內建的
        loader = new WebViewAssetLoader.Builder().addPathHandler("/assets/", web).build();
        int M = FrameLayout.LayoutParams.MATCH_PARENT;
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor(bgHex()));
        row = new LinearLayout(this);
        bar = new View(this);
        bar.setBackgroundColor(Color.parseColor(dark() ? "#161618" : "#D6D4CE"));
        row.addView(bar);
        root.addView(row, new FrameLayout.LayoutParams(M, M));
        handle = new Handle();
        root.addView(handle);
        home = make("home");
        root.addView(home, new FrameLayout.LayoutParams(M, M));
        home.loadUrl(HOME);
        setContentView(root);
        /* 滿版（12/27）：網頁鋪到螢幕四邊，狀態列和手勢條藏起來，從邊緣滑一下才會暫時浮出來（不推擠畫面）。
           只有兩種情況縮進去：鍵盤出現時底部讓開；分割視窗、視窗模式時系統列藏不掉，就讓開它。
           有鏡頭缺口的平板：底色照樣鋪滿，把缺口的大小交給網頁（window.__ntSafe），靠邊的按鍵自己讓開。 */
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int[] bar = new int[4], cut = new int[4];
            int ime = 0;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars()), c = in.getInsets(WindowInsets.Type.displayCutout());
                bar = new int[]{i.left, i.top, i.right, i.bottom};
                cut = new int[]{c.left, c.top, c.right, c.bottom};
                ime = in.getInsets(WindowInsets.Type.ime()).bottom;
            } else {
                bar = new int[]{in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom()};
                if (Build.VERSION.SDK_INT >= 28 && in.getDisplayCutout() != null) {
                    android.view.DisplayCutout c = in.getDisplayCutout();
                    cut = new int[]{c.getSafeInsetLeft(), c.getSafeInsetTop(), c.getSafeInsetRight(), c.getSafeInsetBottom()};
                }
            }
            for (int k = 0; k < 4; k++) if (bar[k] > cut[k]) cut[k] = 0; else bar[k] = 0;
            if (ime > 0) cut[3] = 0;
            v.setPadding(bar[0], bar[1], bar[2], Math.max(bar[3], ime));
            if (!java.util.Arrays.equals(cut, safe)) { safe = cut; for (WebView w : new WebView[]{home, notes, tutor}) tellSafe(w); }
            /* 已經讓開了：不再往下傳，不然新版 WebView 會自己再讓一次 */
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : in.consumeSystemWindowInsets();
        });
        full();
        root.requestApplyInsets();
        ratio = clampRatio(prefs().getFloat("ratio", 0.5f));
        row.addOnLayoutChangeListener((v, l, t, r, bo, ol, ot, or, ob) -> placeHandle());
        show("home");
        /* 換深淺色會重建畫面：原本在筆記就回到筆記（檔案頁），不要被丟回主畫面 */
        if ("notes".equals(prefs().getString("resume", ""))) show("notes");
        prefs().edit().remove("resume").apply();
        updateWeb();
    }

    /** 鏡頭缺口：左、上、右、下（px）。沒有缺口的平板都是 0。 */
    int[] safe = new int[4];

    void tellSafe(WebView w) {
        if (w == null) return;
        float d = getResources().getDisplayMetrics().density;
        w.evaluateJavascript("window.__ntSafe&&window.__ntSafe(" + safe[1] / d + "," + safe[2] / d + "," + safe[3] / d + "," + safe[0] / d + ")", null);
    }

    /** 滿版：畫到螢幕四邊（含鏡頭缺口兩側），藏起狀態列和導覽列。系統開過別的視窗後會把它們叫回來，所以拿回焦點時再藏一次。 */
    void full() {
        android.view.Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = w.getAttributes();
            int c = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            if (p.layoutInDisplayCutoutMode != c) { p.layoutInDisplayCutoutMode = c; w.setAttributes(p); }
        }
        if (Build.VERSION.SDK_INT >= 29) { w.setNavigationBarContrastEnforced(false); w.setStatusBarContrastEnforced(false); }
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            android.view.WindowInsetsController wc = w.getInsetsController();
            if (wc == null) return;
            wc.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            wc.hide(WindowInsets.Type.systemBars());
        } else {
            View d = w.getDecorView();
            d.setSystemUiVisibility(d.getSystemUiVisibility() | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean on) {
        super.onWindowFocusChanged(on);
        if (on) full();
    }

    WebUpdate web;

    /** 到 GitHub 看有沒有新版網頁。下載好時：還在主畫面就馬上換成新版；正在上課或寫筆記就不打擾，下次開 App 才換。 */
    final long openedAt = android.os.SystemClock.elapsedRealtime();
    boolean used; // 打開 App 之後碰過畫面、用過筆或鍵盤

    static boolean swapNow(long sinceOpenMs, boolean used, String mode) { return !used && sinceOpenMs < 30000 && "home".equals(mode); }

    @Override
    public boolean dispatchKeyEvent(android.view.KeyEvent e) { used = true; return super.dispatchKeyEvent(e); }

    void updateWeb() {
        if (web == null) return;
        web.check((t, fresh) -> {
            // 主畫面 app.html 自己管學習／筆記，外殼的 mode 一直是 home，看不出正在上課或寫字。
            // 所以只在剛打開、還沒碰過畫面時換；其他時候留到下次開啟（WebUpdate 建立時會自動用下載好的版本）。
            if (!swapNow(android.os.SystemClock.elapsedRealtime() - openedAt, used, mode)) return;
            web.use(t);
            for (WebView w : new WebView[]{home, notes, tutor}) if (w != null) w.reload();
            if (tutor != null) tutorReady = false;
            if (notes != null) { notesReady = false; filesUp = false; }
            Toast.makeText(this, "已更新到最新版", Toast.LENGTH_SHORT).show();
        });
    }

    /** 統一底色（暗房雙金屬）：深色 #1e1e21、淺色 #eeede9，學習與筆記同色。 */
    /* 新版介面（v5.html）會用 NativeEdge.color(底色, 深色) 告訴外殼目前風格的底色：狀態列、導覽列與外圍跟著換，存起來下次開 App 第一格就對。 */
    String edgeHex() { return prefs().getString("edgeHex", ""); }

    String bgHex() { String e = edgeHex(); if (e.matches("#[0-9A-Fa-f]{6}")) return e; return dark() ? "#1E1E21" : "#EEEDE9"; }

    boolean edgeDark() { String e = edgeHex(); if (!e.matches("#[0-9A-Fa-f]{6}")) return dark(); int c = Color.parseColor(e); return (0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c)) < 140; }

    class Edge {
        @JavascriptInterface
        public void color(String hex) {
            if (hex == null || !hex.matches("#[0-9A-Fa-f]{6}")) return;
            runOnUiThread(() -> {
                if (hex.equalsIgnoreCase(edgeHex())) return;
                prefs().edit().putString("edgeHex", hex).apply();
                edges();
                try { for (WebView w : new WebView[]{home, notes, tutor}) if (w != null) w.setBackgroundColor(Color.parseColor(hex)); } catch (Exception e) { }
            });
        }
    }

    /** 慣用手：右撇子（預設）並排＝左學習右筆記；左撇子＝左筆記右學習。直向一律上學習下筆記。 */
    boolean lefty() { return "left".equals(prefs().getString("hand", "right")); }

    /** 並排時左邊（或上面）是不是筆記 */
    boolean notesFirst() { return lefty() && land(); }

    SharedPreferences prefs() { return getSharedPreferences("notethings", MODE_PRIVATE); }

    int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    static float clampRatio(float r) { return Math.max(0.28f, Math.min(0.72f, r)); }

    boolean land() { return getResources().getConfiguration().orientation != Configuration.ORIENTATION_PORTRAIT; }

    WebView ensure(boolean t) {
        if (t) {
            if (tutor == null) { tutor = make("tutor"); row.addView(tutor, 0); tutor.setVisibility(View.GONE); tutor.loadUrl(TUTOR + tutorKey()); }
            return tutor;
        }
        if (notes == null) { notes = make("notes"); row.addView(notes); notes.setVisibility(View.GONE); notes.loadUrl(NOTES); }
        return notes;
    }

    /** 主畫面出來之後，在背景先準備上次用的那一邊（藏著），點進去就不用等載入。 */
    void warm() {
        if (warmed) return;
        warmed = true;
        root.postDelayed(() -> { if ("home".equals(mode)) { ensure("tutor".equals(prefs().getString("last", "notes"))); arrange(); } }, 500);
        /* 上次用學習模式時，筆記也在稍後準備好（筆記比較常用，點進去就不用等載入） */
        if ("tutor".equals(prefs().getString("last", "notes")))
            root.postDelayed(() -> { if ("home".equals(mode) && notes == null) { ensure(false); arrange(); } }, 3000);
    }

    /** 切換畫面：需要時才建立那一邊的 WebView，沒顯示的一邊只是藏起來（狀態都留著）。 */
    void show(String m) {
        String was = mode;
        mode = "tutor".equals(m) ? "tutor" : "split".equals(m) ? "split" : "notes".equals(m) ? "notes" : "home";
        boolean h = "home".equals(mode);
        boolean t = "tutor".equals(mode) || "split".equals(mode), n = "notes".equals(mode) || "split".equals(mode);
        if (t) ensure(true);
        if (!t) comm(false);   // 離開學習模式：還原系統音訊模式
        if (n) ensure(false);
        boolean wasH = "home".equals(was), wasT = "tutor".equals(was) || "split".equals(was), wasN = "notes".equals(was) || "split".equals(was);
        onPeerAnim(tutorAnim && "split".equals(mode));
        still(home); still(row); still(tutor); still(notes);
        handle.animate().cancel(); handle.setAlpha(1f);
        if (h) {
            home.setVisibility(View.VISIBLE);
            if (!wasH) { // 回主畫面：主畫面由稍大淡入蓋回來，結束後才把底下收起來
                home.setAlpha(0f); home.setScaleX(1.05f); home.setScaleY(1.05f);
                home.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(T_BASE).setInterpolator(EZ).withLayer()
                        .withEndAction(() -> { if ("home".equals(mode)) row.setVisibility(View.INVISIBLE); }).start();
                home.evaluateJavascript("window.__ntHomeEnter&&window.__ntHomeEnter()", null);
            } else row.setVisibility(View.INVISIBLE);
        } else {
            row.setVisibility(View.VISIBLE);
            if (wasH) { // 從主畫面進入：主畫面放大淡出，底下的畫面由稍小推上來
                row.setScaleX(.97f); row.setScaleY(.97f);
                row.animate().scaleX(1f).scaleY(1f).setDuration(T_BASE).setInterpolator(EZ).start();
                home.animate().alpha(0f).scaleX(1.06f).scaleY(1.06f).setDuration(260).setInterpolator(EZ_IO).withLayer()
                        .withEndAction(() -> { if (!"home".equals(mode)) home.setVisibility(View.GONE); }).start();
            } else home.setVisibility(View.GONE);
        }
        arrange();
        if (!h && !wasH && !mode.equals(was)) { // 學習／筆記／並排之間：新出現的一邊從它那一側滑入，原本那一邊淡回來
            boolean land = land();
            float off = dp(56);
            if (t && !wasT) enter(tutor, land ? -off : 0, land ? 0 : -off, 0f, 1f);
            else if (t) enter(tutor, 0, 0, .4f, n == wasN ? 1f : .985f);
            if (n && !wasN) enter(notes, land ? off : 0, land ? 0 : off, 0f, 1f);
            else if (n) enter(notes, 0, 0, .4f, t == wasT ? 1f : .985f);
            if ("split".equals(mode)) { handle.setAlpha(0f); handle.animate().alpha(1f).setDuration(T_BASE).start(); }
        }
        if (h) home.requestFocus(); else (n ? notes : tutor).requestFocus();
        edges();
        if (t) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (!h) prefs().edit().putString("last", "tutor".equals(mode) ? "tutor" : "notes").apply();
        /* 從主畫面進筆記模式：先顯示檔案頁 */
        if ("notes".equals(mode) && !filesUp) coverNotes();
        else if (!"notes".equals(mode)) uncover(false);
        if ("notes".equals(mode) && "home".equals(was)) {
            if (notesReady) notes.evaluateJavascript("window.__ntEnter&&window.__ntEnter()", null); else enterNotes = true;
        }
        tell(notes);
        tell(tutor);
    }

    /** 停掉進行中的過渡，回到正常狀態（連按切換時不會卡在半透明）。 */
    void still(View v) {
        if (v == null) return;
        v.animate().cancel();
        v.setAlpha(1f); v.setScaleX(1f); v.setScaleY(1f); v.setTranslationX(0f); v.setTranslationY(0f);
    }

    /** 一個畫面進場：從位移、透明度、大小回到原位。只動合成層（不重排網頁），所以不掉幀。 */
    void enter(View v, float dx, float dy, float alpha, float scale) {
        if (v == null) return;
        v.setAlpha(alpha); v.setTranslationX(dx); v.setTranslationY(dy); v.setScaleX(scale); v.setScaleY(scale);
        v.animate().alpha(1f).translationX(0f).translationY(0f).scaleX(1f).scaleY(1f).setDuration(T_BASE).setInterpolator(EZ).start();
    }

    void tell(WebView w) { if (w != null) w.evaluateJavascript("window.__ntMode&&window.__ntMode('" + mode + "')", null); }

    /** 依目前模式排版。並排：橫向＝左學習右筆記，直向＝上學習下筆記。 */
    void arrange() {
        boolean split = "split".equals(mode), land = land();
        row.setOrientation(land ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        order();
        int M = LinearLayout.LayoutParams.MATCH_PARENT;
        boolean showT = "tutor".equals(mode) || split, showN = "notes".equals(mode) || split;
        // 在主畫面時，先準備好的那一邊用「看不到但佔滿版面」的方式放著，頁面一開始就照全螢幕排版；
        // 不然第一次點進去會先看到一小塊畫面再放大。
        boolean atHome = "home".equals(mode), preT = atHome && tutor != null && (notes == null || "tutor".equals(prefs().getString("last", "notes")));
        boolean preN = atHome && notes != null && !preT;
        if (tutor != null) {
            tutor.setVisibility(showT ? View.VISIBLE : preT ? View.INVISIBLE : View.GONE);
            tutor.setLayoutParams(split ? new LinearLayout.LayoutParams(land ? 0 : M, land ? M : 0, ratio) : new LinearLayout.LayoutParams(M, M));
        }
        if (notes != null) {
            notes.setVisibility(showN ? View.VISIBLE : preN ? View.INVISIBLE : View.GONE);
            // 看不到筆記時停掉它的動畫與重畫（不會停 JavaScript），把資源讓給學習模式
            if (showN || atHome) notes.onResume(); else notes.onPause();
            notes.setLayoutParams(split ? new LinearLayout.LayoutParams(land ? 0 : M, land ? M : 0, 1f - ratio) : new LinearLayout.LayoutParams(M, M));
        }
        bar.setVisibility(split ? View.VISIBLE : View.GONE);
        bar.setLayoutParams(new LinearLayout.LayoutParams(land ? dp(6) : M, land ? M : dp(6)));
        handle.setVisibility(split ? View.VISIBLE : View.GONE);
        handle.land = land;
        int T = dp(44);
        handle.setLayoutParams(new FrameLayout.LayoutParams(land ? T : FrameLayout.LayoutParams.MATCH_PARENT, land ? FrameLayout.LayoutParams.MATCH_PARENT : T));
        row.requestLayout();
        row.post(this::placeHandle);
    }

    /** 依慣用手決定左右：左撇子橫向時把 row 設成由右往左排（只是畫的方向反過來，WebView 不拆下重掛，語音不會斷）。 */
    void order() { row.setLayoutDirection(notesFirst() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR); }

    /** 把手（比分隔線寬很多的觸控區）對齊分隔線中央。 */
    void placeHandle() {
        if (handle == null || handle.drag || !"split".equals(mode)) return;
        float T = dp(44);
        if (land()) { handle.setX(row.getLeft() + bar.getLeft() + bar.getWidth() / 2f - T / 2f); handle.setY(row.getTop()); }
        else { handle.setY(row.getTop() + bar.getTop() + bar.getHeight() / 2f - T / 2f); handle.setX(row.getLeft()); }
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if (nightNow() != createdNight) { recreate(); return; } // 深淺色換了：重建畫面，網頁才會拿到新的深淺色
        arrange();
    }

    /**
     * 並排時中間的把手。觸控區寬 44dp（手指、S Pen 都好抓），蓋在兩個頁面交界上。
     * 拖的時候只移動把手和一條亮線（兩個頁面不跟著重排，所以不卡），放手才套用。
     * 靠近 1/3、1/2、2/3 會吸附並震一下；拖到邊緣＝收起那一邊；點兩下回到一半。
     */
    class Handle extends View {
        boolean land = true, drag;
        float down, start;
        long lastTap;
        int snapNow = -2;
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);

        Handle() { super(MainActivity.this); setElevation(dp(10)); }

        float total() { return land ? row.getWidth() : row.getHeight(); }

        float origin() { return land ? row.getLeft() : row.getTop(); }

        float center() { return (land ? getX() : getY()) + dp(44) / 2f - origin(); }

        /** 目前位置對應的結果：-1 收起學習、3 收起筆記、0..2 吸附點、-2 自由位置 */
        int zone(float r) {
            if (r < 0.16f) return -1;
            if (r > 0.84f) return 3;
            for (int i = 0; i < SNAP.length; i++) if (Math.abs(r - SNAP[i]) < 0.035f) return i;
            return -2;
        }

        @Override
        protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), cx = w / 2, cy = h / 2;
            if (drag) { // 整條亮線：放手後分隔線會在這裡
                p.setColor(Color.parseColor(snapNow == -1 || snapNow == 3 ? (dark() ? "#C7CBD1" : "#5F646C") : (dark() ? "#C9A96A" : "#9C7A3C")));
                float t = dp(snapNow >= 0 ? 4 : 3);
                if (land) c.drawRect(cx - t / 2, 0, cx + t / 2, h, p); else c.drawRect(0, cy - t / 2, w, cy + t / 2, p);
            }
            float kw = dp(drag ? 22 : 18), kh = dp(drag ? 72 : 60), r = dp(11);
            p.setColor(Color.parseColor(dark() ? (drag ? "#34343A" : "#2C2C31") : (drag ? "#FFFFFF" : "#F7F6F3")));
            if (land) c.drawRoundRect(cx - kw / 2, cy - kh / 2, cx + kw / 2, cy + kh / 2, r, r, p);
            else c.drawRoundRect(cx - kh / 2, cy - kw / 2, cx + kh / 2, cy + kw / 2, r, r, p);
            p.setColor(Color.parseColor(drag ? (dark() ? "#C9A96A" : "#9C7A3C") : (dark() ? "#9B9A96" : "#6B6A66")));
            float gw = dp(4), gh = dp(28), gr = dp(2);
            if (land) c.drawRoundRect(cx - gw / 2, cy - gh / 2, cx + gw / 2, cy + gh / 2, gr, gr, p);
            else c.drawRoundRect(cx - gh / 2, cy - gw / 2, cx + gh / 2, cy + gw / 2, gr, gr, p);
        }

        @Override
        public boolean onTouchEvent(MotionEvent e) {
            float pos = land ? e.getRawX() : e.getRawY();
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    drag = true; down = pos; start = land ? getX() : getY(); snapNow = zone(center() / Math.max(1f, total()));
                    getParent().requestDisallowInterceptTouchEvent(true); invalidate();
                    return true;
                case MotionEvent.ACTION_MOVE: {
                    float T = dp(44), v = Math.max(origin() - T / 2f, Math.min(origin() + total() - T / 2f, start + pos - down));
                    if (land) setX(v); else setY(v);
                    int z = zone(center() / Math.max(1f, total()));
                    if (z != snapNow) { snapNow = z; if (z != -2) performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK); }
                    invalidate();
                    return true;
                }
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL: {
                    boolean moved = Math.abs(pos - down) > dp(6);
                    float r = center() / Math.max(1f, total());
                    drag = false; invalidate();
                    if (!moved) { // 點一下不動；點兩下回到一半
                        long now = e.getEventTime();
                        if (now - lastTap < 350) { ratio = 0.5f; prefs().edit().putFloat("ratio", ratio).apply(); arrange(); }
                        lastTap = now; placeHandle();
                        return true;
                    }
                    boolean flip = notesFirst(); // 左邊是筆記：位置要換算成學習那一邊的比例
                    int z = zone(r);
                    if (z == -1) show(flip ? "tutor" : "notes");
                    else if (z == 3) show(flip ? "notes" : "tutor");
                    else { float f = z >= 0 ? SNAP[z] : r; ratio = clampRatio(flip ? 1f - f : f); prefs().edit().putFloat("ratio", ratio).apply(); arrange(); }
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
        web.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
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
        web.setBackgroundColor(Color.parseColor(bgHex())); // 還沒畫好之前的底色，切換時不會閃白
        web.addJavascriptInterface(new Bridge(), "NativeDL");
        web.addJavascriptInterface(new PrintBridge(), "NativeNotes");
        web.addJavascriptInterface(new Edge(), "NativeEdge");
        web.addJavascriptInterface(new NTAuth(this, web), "NTAuth");
        web.addJavascriptInterface(new NTFolder(this, web), "NTFolder");
        web.addJavascriptInterface(new NTMove(this, web), "NTMove");
        web.addJavascriptInterface(new Mode(who), "NativeMode");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageCommitVisible(WebView v, String u) { tellSafe(v); }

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
        if (NTAuth.handle(req, res, data)) return;
        if (NTFolder.handle(req, res, data)) return;
        if (NTMove.handle(req, res, data)) return;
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
        if (notes == null || "tutor".equals(mode) || "home".equals(mode) || ev.getPointerCount() < 1) return;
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
    public boolean dispatchTouchEvent(MotionEvent ev) { used = true; spen(ev, true); notesTouch(ev); return super.dispatchTouchEvent(ev); }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent ev) { used = true; spen(ev, false); notesTouch(ev); return super.dispatchGenericMotionEvent(ev); }

    /* ---------- 並排效能 ----------
       並排時兩個 WebView 在同一個視窗裡：學習那邊的動畫每畫一格，整個視窗（包含筆記那邊的所有圖層）都要重新合成一次。
       動畫在播、而且筆記那邊最近沒人碰時，把筆記暫時畫進一張硬體圖層，之後每一格只要貼這一張圖；
       手指或筆一碰到（或筆懸停）筆記那邊就立刻還原，寫字不受影響。
       同時告訴筆記頁先別做背景輪詢（兩個網頁共用同一條主執行緒）。 */
    /* 第一次進筆記模式時，筆記網頁還在載入（會依序閃過空白頁、編輯頁、最後才是檔案頁）。
       用一張和檔案頁同色的遮罩蓋住，檔案頁畫好（filesShown）才淡出；最多蓋 8 秒。 */
    View cover;
    boolean filesUp;
    final Runnable uncover = () -> uncover(false);

    void coverNotes() {
        if (filesUp) return;
        if (cover == null) {
            cover = new View(this);
            cover.setClickable(true);
            root.addView(cover, root.indexOfChild(handle), new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        }
        cover.animate().cancel();
        cover.setBackgroundColor(Color.parseColor(bgHex()));
        cover.setAlpha(1f);
        cover.setVisibility(View.VISIBLE);
        root.removeCallbacks(uncover);
        root.postDelayed(uncover, 8000);
    }

    void uncover(boolean fade) {
        root.removeCallbacks(uncover);
        if (cover == null || cover.getVisibility() != View.VISIBLE) return;
        if (!fade) { cover.setVisibility(View.GONE); return; }
        cover.animate().alpha(0f).setDuration(180).setInterpolator(EZ_IO).withEndAction(() -> cover.setVisibility(View.GONE)).start();
    }

    boolean tutorAnim, peerAnim, notesLayer;
    long notesTouchT;
    final Runnable relayer = () -> { if (peerAnim && android.os.SystemClock.uptimeMillis() - notesTouchT >= 1200) onPeerAnim(true); };

    void notesTouch(MotionEvent ev) {
        if (notes == null || !"split".equals(mode) || ev.getPointerCount() < 1) return;
        int[] o = new int[2];
        notes.getLocationOnScreen(o);
        float x = ev.getRawX(), y = ev.getRawY();
        if (x < o[0] || y < o[1] || x > o[0] + notes.getWidth() || y > o[1] + notes.getHeight()) return;
        notesTouchT = ev.getEventTime();
        if (notesLayer) setNotesLayer(false);
        int a = ev.getActionMasked();
        if (peerAnim && (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL || a == MotionEvent.ACTION_HOVER_EXIT)) {
            root.removeCallbacks(relayer);
            root.postDelayed(relayer, 1300);
        }
    }

    void setNotesLayer(boolean on) {
        if (notes == null || on == notesLayer) return;
        notesLayer = on;
        notes.setLayerType(on ? View.LAYER_TYPE_HARDWARE : View.LAYER_TYPE_NONE, null);
    }

    void onPeerAnim(boolean on) {
        boolean split = "split".equals(mode);
        boolean was = peerAnim;
        peerAnim = on && split;
        if (notes != null && notesReady && was != peerAnim)
            notes.evaluateJavascript("window.__ntPeerAnim&&window.__ntPeerAnim(" + (peerAnim ? 1 : 0) + ")", null);
        if (!peerAnim) { setNotesLayer(false); return; }
        if (Build.VERSION.SDK_INT >= 29 && android.os.SystemClock.uptimeMillis() - notesTouchT > 1200) setNotesLayer(true);
    }

    /* 正式版整個 App 是一個網頁（mode 一直是 home）：返回鍵交給網頁，先收視窗、再回上一個畫面（app/back.js 的 __ntBack）。
       網頁說沒有上一個了才離開；離開是退到背景，上到一半的課和寫到一半的筆記都還在。
       網頁沒有回答（卡住、還沒載入）時，再按一次一定離得開。 */
    long backAsk;
    void webBack() {
        long t = android.os.SystemClock.uptimeMillis();
        if (backAsk != 0 && t - backAsk > 800) { backAsk = 0; moveTaskToBack(true); return; }
        if (backAsk != 0) return;
        backAsk = t;
        home.evaluateJavascript("(function(){try{return window.__ntBack?window.__ntBack():0}catch(e){return 0}})()", v -> {
            if (backAsk == 0) return;
            backAsk = 0;
            if (!"1".equals(v)) moveTaskToBack(true);
        });
    }

    @Override
    public void onBackPressed() {
        if ("home".equals(mode)) { webBack(); return; }
        WebView cur = "tutor".equals(mode) ? tutor : notes;
        if (!"split".equals(mode) && cur != null && cur.canGoBack()) cur.goBack();
        else show("home");
    }

    /* 實驗開關（預設關）：學習模式收音時改用通話模式＋擴音，讓系統的回音消除生效。
       網頁用 NativeMode.commAudio(true/false) 控制；離開學習模式或關閉 App 時一定還原。 */
    boolean commOn = false;
    void comm(boolean on) {
        if (on == commOn) return;
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            if (am == null) return;
            if (on) {
                am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                if (Build.VERSION.SDK_INT >= 31) {
                    for (AudioDeviceInfo d : am.getAvailableCommunicationDevices())
                        if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) { am.setCommunicationDevice(d); break; }
                } else am.setSpeakerphoneOn(true);
            } else {
                if (Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice(); else am.setSpeakerphoneOn(false);
                am.setMode(AudioManager.MODE_NORMAL);
            }
            commOn = on;
        } catch (Exception e) { /* 做不到就維持原狀 */ }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if ("home".equals(mode)) updateWeb(); // 每 10 分鐘最多檢查一次
    }

    @Override
    protected void onDestroy() {
        comm(false);
        if (home != null) home.destroy();
        if (notes != null) notes.destroy();
        if (tutor != null) tutor.destroy();
        super.onDestroy();
    }

    /** 網頁用：切換畫面、兩個頁面互傳訊息。每個 WebView 各有一個（知道自己是哪一邊）。 */
    class Mode {
        final String who;

        Mode(String w) { who = w; }

        @JavascriptInterface
        public void go(String m) { runOnUiThread(() -> show(m)); }

        @JavascriptInterface
        public String current() { return mode; }

        @JavascriptInterface
        public void commAudio(boolean on) { runOnUiThread(() -> { if (!on || "tutor".equals(mode) || "split".equals(mode)) comm(on); }); }

        @JavascriptInterface
        public String themeNow() { return MainActivity.this.theme(); }

        /** 慣用手 "right"／"left"：決定並排時學習在左還是右 */
        @JavascriptInterface
        public String handNow() { return lefty() ? "left" : "right"; }

        @JavascriptInterface
        public void hand(String h) {
            runOnUiThread(() -> {
                prefs().edit().putString("hand", "left".equals(h) ? "left" : "right").apply();
                if ("split".equals(mode)) arrange();
            });
        }

        @JavascriptInterface
        public void theme(String t) {
            runOnUiThread(() -> {
                String v = "light".equals(t) ? "light" : "dark";
                if (v.equals(MainActivity.this.theme())) return;
                prefs().edit().putString("theme", v).putString("resume", "notes".equals(mode) ? "notes" : "").apply();
                edges();
                applyNight();
                String js = "window.__ntTheme&&window.__ntTheme('" + v + "')";
                for (WebView w : new WebView[]{home, notes, tutor}) if (w != null) w.evaluateJavascript(js, null);
            });
        }

        @JavascriptInterface
        public void post(String json) { if (!"home".equals(who)) runOnUiThread(() -> deliver(!"tutor".equals(who), json)); }

        @JavascriptInterface
        public void ready(String w) {
            runOnUiThread(() -> {
                if ("home".equals(who)) { warm(); return; }
                boolean t = "tutor".equals(who);
                if (t) tutorReady = true; else notesReady = true;
                flush(t);
                if (!t && enterNotes) { enterNotes = false; notes.evaluateJavascript("window.__ntEnter&&window.__ntEnter()", null); }
            });
        }

        @JavascriptInterface
        public boolean hasTutor() { return tutor != null && tutorReady; }

        /** 筆記的檔案頁畫好了（掀開遮罩） */
        @JavascriptInterface
        public void filesShown() { if (!"tutor".equals(who)) runOnUiThread(() -> { filesUp = true; uncover(true); }); }

        /** 學習那邊的動畫開始／停止（並排效能用） */
        @JavascriptInterface
        public void anim(boolean on) { if ("tutor".equals(who)) runOnUiThread(() -> { tutorAnim = on; onPeerAnim(on); }); }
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
