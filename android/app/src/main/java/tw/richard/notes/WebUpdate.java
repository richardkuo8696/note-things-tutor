package tw.richard.notes;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebResourceResponse;

import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import org.json.JSONObject;

/**
 * 網頁自動更新：App 開啟時到 GitHub 抓最新的網頁程式（學習、筆記、主畫面），之後重開 App 就是新版，不用重裝 APK。
 *
 * - 最新版由 GitHub Actions（main 上線時）用 android/bundle.py 包好，放在 Release「web-latest」：web.json（版本）＋ web.zip。
 * - 下載後解到 App 私有資料夾 files/web/&lt;版本&gt;/，網址仍是 https://appassets.androidplatform.net/assets/…，
 *   所以筆記、金鑰、設定（localStorage、IndexedDB）都和原本同一個來源，不會不見。
 * - 有下載版就優先用；檔案不在下載版裡（金鑰 key.txt、筆記 seed、音樂）一律用 APK 內建的。
 * - 沒網路、下載失敗、或下載版比 APK 內建的舊：用 APK 內建的。
 */
class WebUpdate implements WebViewAssetLoader.PathHandler {
    static final String BASE = "https://github.com/richardkuo8696/note-things-tutor/releases/download/web-latest/";

    interface Done { void ready(long t, boolean fresh); }

    final Context ctx;
    final WebViewAssetLoader.AssetsPathHandler apk;
    final WebPack pack; // 內建網頁的壓縮包（沒有就空的）
    final File root;
    volatile File dir; // 目前使用中的下載版資料夾（null＝用 APK 內建）
    final long builtin; // APK 內建網頁的版本（commit 時間，秒）
    volatile boolean busy;
    long lastCheck;

    WebUpdate(Context c) {
        ctx = c;
        apk = new WebViewAssetLoader.AssetsPathHandler(c);
        pack = new WebPack(p -> c.getAssets().open(p));
        root = new File(c.getFilesDir(), "web");
        builtin = readT(open("webver.json"));
        long t = prefs().getLong("webt", 0);
        File d = new File(root, String.valueOf(t));
        if (t > builtin && new File(d, "tutor/index.html").isFile()) dir = d;
    }

    SharedPreferences prefs() { return ctx.getSharedPreferences("notethings", Context.MODE_PRIVATE); }

    long current() { return dir != null ? prefs().getLong("webt", 0) : builtin; }

    InputStream open(String p) { try { return ctx.getAssets().open(p); } catch (Exception e) { return null; } }

    static long readT(InputStream in) {
        if (in == null) return 0;
        try (InputStream i = in) { return new JSONObject(new String(readAll(i), "UTF-8")).optLong("t", 0); } catch (Exception e) { return 0; }
    }

    static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[8192];
        int n;
        while ((n = in.read(b)) > 0) o.write(b, 0, n);
        return o.toByteArray();
    }

    static void del(File f) {
        File[] k = f.listFiles();
        if (k != null) for (File c : k) del(c);
        f.delete();
    }

    /** 不從下載版拿的檔案：金鑰、個人筆記資料、音樂 */
    static boolean apkOnly(String p) { return p.endsWith("key.txt") || p.startsWith("notes/seed/") || p.startsWith("tutor/music/"); }

    @Override
    public WebResourceResponse handle(String path) {
        File d = dir;
        if (d != null && !apkOnly(path)) {
            try {
                File f = new File(d, path);
                if (f.isFile() && f.getCanonicalPath().startsWith(d.getCanonicalPath() + File.separator)) {
                    return reply(path, new FileInputStream(f));
                }
            } catch (Exception e) { }
        }
        InputStream in = pack.open(path);
        return in != null ? reply(path, in) : apk.handle(path);
    }

    static WebResourceResponse reply(String path, InputStream in) {
        String m = mime(path);
        return new WebResourceResponse(m, m.startsWith("text/") || m.endsWith("javascript") || m.endsWith("json") ? "utf-8" : null, in);
    }

    static String mime(String p) {
        String s = p.toLowerCase();
        if (s.endsWith(".html") || s.endsWith(".htm")) return "text/html";
        if (s.endsWith(".js") || s.endsWith(".mjs")) return "application/javascript";
        if (s.endsWith(".css")) return "text/css";
        if (s.endsWith(".json") || s.endsWith(".webmanifest")) return "application/json";
        if (s.endsWith(".svg")) return "image/svg+xml";
        if (s.endsWith(".png")) return "image/png";
        if (s.endsWith(".jpg") || s.endsWith(".jpeg")) return "image/jpeg";
        if (s.endsWith(".webp")) return "image/webp";
        if (s.endsWith(".mp3")) return "audio/mpeg";
        if (s.endsWith(".wasm")) return "application/wasm";
        if (s.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    static HttpURLConnection conn(String u, int timeout) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(timeout);
        c.setReadTimeout(timeout * 3);
        c.setInstanceFollowRedirects(true);
        c.setUseCaches(false);
        c.setRequestProperty("Cache-Control", "no-cache");
        return c;
    }

    /** 背景檢查並下載新版。下載好就呼叫 done（主執行緒），由外殼決定馬上套用還是下次開啟時套用。 */
    void check(Done done) {
        long now = System.currentTimeMillis();
        if (busy || now - lastCheck < 10 * 60 * 1000L) return;
        busy = true;
        lastCheck = now;
        new Thread(() -> {
            try {
                // 清掉用不到的舊版本資料夾（留下使用中的）
                File keep = dir;
                // 已下載、等下次開啟才換的那一版也要留著（以前會被清掉，下次開啟就退回 APK 內建的舊版）
                long got = prefs().getLong("webt", 0);
                File next = new File(root, String.valueOf(got));
                File[] all = root.listFiles();
                if (all != null) for (File f : all) if (!f.equals(keep) && !f.equals(next)) del(f);
                HttpURLConnection c = conn(BASE + "web.json?_=" + now, 6000);
                if (c.getResponseCode() != 200) return;
                long t;
                try (InputStream in = c.getInputStream()) { t = new JSONObject(new String(readAll(in), "UTF-8")).optLong("t", 0); }
                if (t <= current() || (t == got && new File(next, "tutor/index.html").isFile())) return;
                File d = new File(root, String.valueOf(t)), tmp = new File(root, "tmp-" + t);
                del(tmp);
                tmp.mkdirs();
                HttpURLConnection z = conn(BASE + "web.zip?_=" + now, 10000);
                if (z.getResponseCode() != 200) return;
                String base = tmp.getCanonicalPath() + File.separator;
                try (ZipInputStream zin = new ZipInputStream(z.getInputStream())) {
                    ZipEntry e;
                    byte[] b = new byte[16384];
                    while ((e = zin.getNextEntry()) != null) {
                        File f = new File(tmp, e.getName());
                        if (!f.getCanonicalPath().startsWith(base)) continue;
                        if (e.isDirectory()) { f.mkdirs(); continue; }
                        f.getParentFile().mkdirs();
                        try (OutputStream o = new FileOutputStream(f)) { int n; while ((n = zin.read(b)) > 0) o.write(b, 0, n); }
                    }
                }
                File idx = new File(tmp, "tutor/index.html"), nidx = new File(tmp, "notes/index.html");
                if (!idx.isFile() || idx.length() < 100000 || !nidx.isFile() || nidx.length() < 100000) { del(tmp); return; }
                del(d);
                if (!tmp.renameTo(d)) { del(tmp); return; }
                prefs().edit().putLong("webt", t).commit();
                new Handler(Looper.getMainLooper()).post(() -> done.ready(t, true));
            } catch (Exception e) {
            } finally { busy = false; }
        }).start();
    }

    /** 下載好的版本現在就開始用（頁面要重新載入才會看到） */
    void use(long t) {
        File d = new File(root, String.valueOf(t));
        if (new File(d, "tutor/index.html").isFile()) dir = d;
    }
}
