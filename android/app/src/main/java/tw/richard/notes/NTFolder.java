package tw.richard.notes;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

import org.json.JSONArray;
import org.json.JSONObject;

/*
 * 裝置資料夾（12/20 Richard：資料以裝置為主，使用者可以選自己平板上的一個資料夾，App 把裡面的檔案拿來用、同步上傳到雲端硬碟，
 * 講義 PDF 和筆記備份也可以存回這個資料夾）。
 * 用 Android 的「開啟資料夾」(ACTION_OPEN_DOCUMENT_TREE)：使用者自己選，App 只拿得到那一個資料夾（含子資料夾），權限會一直保留到他換資料夾。
 * 網頁（android/web/handout.js）呼叫：
 *   NTFolder.auto()            不用選資料夾：直接用「Documents/Note Things」，能用就回資料夾名稱，不能用回 ""（Android 10 以上）。
 *                              12/27：Android 11 起系統不准選「內部儲存空間」最上層和 Download，選資料夾畫面打開常常就停在那裡，「使用這個資料夾」是灰的，只能退出來。
 *                              這裡改走 MediaStore，App 在 Documents 裡放自己的檔案不需要任何權限；只看得到自己放的檔案。想讀別的資料夾再用 pick()。
 *   NTFolder.pick()            跳出系統的選資料夾畫面，結果回呼 window.__ntFolderResult(ok, 資料夾名稱或錯誤)
 *   NTFolder.name()            目前資料夾名稱（沒選回 ""）
 *   NTFolder.list()            JSON：[{id, name, path, size, t, mime}]（往下兩層，最多 500 個檔案）
 *   NTFolder.read(id)          檔案內容 base64（最多 20MB，太大回 ""）
 *   NTFolder.write(name, mime, base64)  在資料夾最上層建立或覆蓋這個檔名，成功回 true
 *   NTFolder.clear()           忘記這個資料夾
 */
public class NTFolder {
    static final int REQ = 7311;
    static NTFolder pending;
    private final Activity act;
    private final WebView web;

    NTFolder(Activity act, WebView web) { this.act = act; this.web = web; }

    private SharedPreferences prefs() { return act.getSharedPreferences("notethings", Activity.MODE_PRIVATE); }
    private Uri tree() { String s = prefs().getString("folder_tree", ""); return s.isEmpty() ? null : Uri.parse(s); }

    /* ---------- 不用選的那個資料夾：Documents/Note Things ---------- */
    static final String HOME = "Note Things", HOME_PATH = "Documents/" + HOME + "/";
    private static Uri media() { return MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY); }
    private boolean home() { return Build.VERSION.SDK_INT >= 29 && tree() == null && prefs().getBoolean("folder_home", false); }

    @JavascriptInterface
    public String auto() {
        if (Build.VERSION.SDK_INT < 29 || !Environment.MEDIA_MOUNTED.equals(Environment.getExternalStorageState())) return "";
        clear();
        prefs().edit().putBoolean("folder_home", true).apply();
        return name();
    }

    private JSONArray homeList() throws Exception {
        JSONArray out = new JSONArray();
        String[] cols = {MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.MIME_TYPE, MediaStore.MediaColumns.SIZE, MediaStore.MediaColumns.DATE_MODIFIED};
        try (Cursor c = act.getContentResolver().query(media(), cols, MediaStore.MediaColumns.RELATIVE_PATH + "=? AND " + MediaStore.MediaColumns.OWNER_PACKAGE_NAME + "=?",
                new String[]{HOME_PATH, act.getPackageName()}, null)) {
            while (c != null && c.moveToNext() && out.length() < 500) {
                String nm = c.getString(1), mt = c.getString(2); if (nm == null) continue;
                JSONObject o = new JSONObject();
                o.put("id", c.getString(0)); o.put("name", nm); o.put("path", nm); o.put("mime", mt == null ? "" : mt);
                o.put("size", c.isNull(3) ? 0 : c.getLong(3)); o.put("t", c.isNull(4) ? 0 : c.getLong(4) * 1000);
                out.put(o);
            }
        }
        return out;
    }

    private Uri fileUri(Uri t, String id) { return t == null ? ContentUris.withAppendedId(media(), Long.parseLong(id)) : DocumentsContract.buildDocumentUriUsingTree(t, id); }

    /* 寫完再看一次檔案真的有那麼大，才算成功（空間滿了、記憶卡拔掉時不可以回報「已備份」） */
    private boolean put(Uri doc, byte[] b) throws Exception {
        ContentResolver cr = act.getContentResolver();
        try (OutputStream o = cr.openOutputStream(doc, "wt")) { if (o == null) return false; o.write(b); o.flush(); }
        try (ParcelFileDescriptor f = cr.openFileDescriptor(doc, "r")) { long n = f == null ? -1 : f.getStatSize(); return n < 0 ? f != null : n == b.length; }
    }

    private boolean homeWrite(String name, String mime, byte[] b) throws Exception {
        JSONArray L = homeList();
        for (int i = 0; i < L.length(); i++) if (name.equals(L.getJSONObject(i).getString("name"))) return put(fileUri(null, L.getJSONObject(i).getString("id")), b);
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, name); v.put(MediaStore.MediaColumns.MIME_TYPE, mime); v.put(MediaStore.MediaColumns.RELATIVE_PATH, HOME_PATH);
        Uri u = act.getContentResolver().insert(media(), v); if (u == null) return false;
        boolean ok = false;
        try { ok = put(u, b); } finally { if (!ok) try { act.getContentResolver().delete(u, null, null); } catch (Exception e) { } }
        return ok;
    }

    private void reply(boolean ok, String s) {
        final String js = "window.__ntFolderResult&&window.__ntFolderResult(" + ok + "," + JSONObject.quote(s == null ? "" : s) + ")";
        act.runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    @JavascriptInterface
    public boolean ok() { return true; }

    @JavascriptInterface
    public void pick() {
        act.runOnUiThread(() -> {
            try {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:Documents"));   // 從 Documents 開始：最上層和 Download 系統不准選
                pending = this;
                act.startActivityForResult(i, REQ);
            } catch (Exception e) { pending = null; reply(false, "這台裝置不能選資料夾"); }
        });
    }

    static boolean handle(int req, int res, Intent data) {
        if (req != REQ || pending == null) return false;
        NTFolder f = pending; pending = null;
        if (res != Activity.RESULT_OK || data == null || data.getData() == null) { f.reply(false, "沒有選資料夾"); return true; }
        Uri u = data.getData();
        try {
            f.act.getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (Exception e) { /* 有些資料夾只給讀，照樣用 */ }
        Uri old = f.tree();
        if (old != null && !old.equals(u)) { try { f.act.getContentResolver().releasePersistableUriPermission(old, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception e) { } }
        f.prefs().edit().putString("folder_tree", u.toString()).apply();
        f.reply(true, f.name());
        return true;
    }

    @JavascriptInterface
    public String name() {
        if (home()) return "Documents/" + HOME;
        Uri t = tree(); if (t == null) return "";
        try {
            Uri d = DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t));
            try (Cursor c = act.getContentResolver().query(d, new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
                if (c != null && c.moveToFirst()) return c.getString(0);
            }
        } catch (Exception e) { }
        return "資料夾";
    }

    @JavascriptInterface
    public void clear() {
        Uri t = tree();
        if (t != null) { try { act.getContentResolver().releasePersistableUriPermission(t, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception e) { } }
        prefs().edit().remove("folder_tree").remove("folder_home").apply();
    }

    @JavascriptInterface
    public String list() {
        if (home()) { try { return homeList().toString(); } catch (Exception e) { return "[]"; } }
        JSONArray out = new JSONArray();
        Uri t = tree(); if (t == null) return out.toString();
        try { walk(t, DocumentsContract.getTreeDocumentId(t), "", 0, out); } catch (Exception e) { }
        return out.toString();
    }

    private void walk(Uri t, String docId, String prefix, int depth, JSONArray out) throws Exception {
        Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(t, docId);
        String[] cols = {DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED};
        try (Cursor c = act.getContentResolver().query(kids, cols, null, null, null)) {
            if (c == null) return;
            while (c.moveToNext() && out.length() < 500) {
                String id = c.getString(0), nm = c.getString(1), mt = c.getString(2);
                if (nm == null || nm.startsWith(".")) continue;
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mt)) { if (depth < 2) walk(t, id, prefix + nm + "/", depth + 1, out); continue; }
                JSONObject o = new JSONObject();
                o.put("id", id); o.put("name", nm); o.put("path", prefix + nm); o.put("mime", mt == null ? "" : mt);
                o.put("size", c.isNull(3) ? 0 : c.getLong(3)); o.put("t", c.isNull(4) ? 0 : c.getLong(4));
                out.put(o);
            }
        }
    }

    @JavascriptInterface
    public String read(String id) {
        Uri t = tree(); if ((t == null && !home()) || id == null) return "";
        try (InputStream in = act.getContentResolver().openInputStream(fileUri(t, id))) {
            if (in == null) return "";
            ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; long tot = 0;
            while ((n = in.read(b)) > 0) { tot += n; if (tot > 20L * 1024 * 1024) return ""; bo.write(b, 0, n); }
            return Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) { return ""; }
    }

    @JavascriptInterface
    public boolean write(String name, String mime, String b64) {
        Uri t = tree(); if ((t == null && !home()) || name == null || b64 == null) return false;
        if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
        try {
            byte[] b = Base64.decode(b64, Base64.DEFAULT);
            if (t == null) return homeWrite(name, mime, b);
            ContentResolver cr = act.getContentResolver();
            String rootId = DocumentsContract.getTreeDocumentId(t);
            Uri doc = null;
            Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(t, rootId);
            try (Cursor c = cr.query(kids, new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
                while (c != null && c.moveToNext()) if (name.equals(c.getString(1))) { doc = DocumentsContract.buildDocumentUriUsingTree(t, c.getString(0)); break; }
            }
            if (doc == null) doc = DocumentsContract.createDocument(cr, DocumentsContract.buildDocumentUriUsingTree(t, rootId), mime, name);
            if (doc == null) return false;
            return put(doc, b);
        } catch (Exception e) { return false; }
    }
}
