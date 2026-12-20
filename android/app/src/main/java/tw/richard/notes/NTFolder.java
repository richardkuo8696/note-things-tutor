package tw.richard.notes;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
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
        prefs().edit().remove("folder_tree").apply();
    }

    @JavascriptInterface
    public String list() {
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
        Uri t = tree(); if (t == null || id == null) return "";
        try (InputStream in = act.getContentResolver().openInputStream(DocumentsContract.buildDocumentUriUsingTree(t, id))) {
            if (in == null) return "";
            ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; long tot = 0;
            while ((n = in.read(b)) > 0) { tot += n; if (tot > 20L * 1024 * 1024) return ""; bo.write(b, 0, n); }
            return Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) { return ""; }
    }

    @JavascriptInterface
    public boolean write(String name, String mime, String b64) {
        Uri t = tree(); if (t == null || name == null || b64 == null) return false;
        try {
            ContentResolver cr = act.getContentResolver();
            String rootId = DocumentsContract.getTreeDocumentId(t);
            Uri doc = null;
            Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(t, rootId);
            try (Cursor c = cr.query(kids, new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
                while (c != null && c.moveToNext()) if (name.equals(c.getString(1))) { doc = DocumentsContract.buildDocumentUriUsingTree(t, c.getString(0)); break; }
            }
            if (doc == null) doc = DocumentsContract.createDocument(cr, DocumentsContract.buildDocumentUriUsingTree(t, rootId), mime == null || mime.isEmpty() ? "application/octet-stream" : mime, name);
            if (doc == null) return false;
            try (OutputStream o = cr.openOutputStream(doc, "wt")) { if (o == null) return false; o.write(Base64.decode(b64, Base64.DEFAULT)); }
            return true;
        } catch (Exception e) { return false; }
    }
}
