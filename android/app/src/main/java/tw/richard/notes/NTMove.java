package tw.richard.notes;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import java.io.InputStream;

import org.json.JSONArray;
import org.json.JSONObject;

/*
 * 從其他筆記 App 搬過來（12/27 Richard）：使用者選一個放著匯出檔的資料夾，App 只讀、不寫，之後自己看有沒有新的。
 * 跟 NTFolder（備份、講義用的那個資料夾）分開記，選這個不會把原本連好的資料夾換掉。
 * 網頁（app/move.js）呼叫：
 *   NTMove.pick()          跳出系統的選資料夾畫面，結果回呼 window.__ntMoveResult(ok, 資料夾名稱或錯誤)
 *   NTMove.list()          JSON：[{id, path, size, t}]，只列 PDF、壓縮檔和各家筆記檔（往下八層，最多 5000 個）
 *   NTMove.read(id, from)  從第 from 個位元組開始讀一段（最多 3MB）的 base64；讀完回 ""，讀不到回 "!"
 *   NTMove.clear()         忘記這個資料夾
 */
public class NTMove {
    static final int REQ = 7312;
    static final int PART = 3 * 1024 * 1024;
    static NTMove pending;
    private final Activity act;
    private final WebView web;
    /* 大檔一段一段讀：記著上一段停在哪裡，接著讀，不用每次從頭跳過去 */
    private InputStream in;
    private String inId = "";
    private long inAt;

    NTMove(Activity act, WebView web) { this.act = act; this.web = web; }

    private SharedPreferences prefs() { return act.getSharedPreferences("notethings", Activity.MODE_PRIVATE); }
    private Uri tree() { String s = prefs().getString("move_tree", ""); return s.isEmpty() ? null : Uri.parse(s); }

    private void reply(boolean ok, String s) {
        final String js = "window.__ntMoveResult&&window.__ntMoveResult(" + ok + "," + JSONObject.quote(s == null ? "" : s) + ")";
        act.runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    /* 同一個資料夾可能也是備份用的那個（NTFolder），那時權限要留著 */
    private void release(Uri u) {
        if (u == null || u.toString().equals(prefs().getString("folder_tree", ""))) return;
        try { act.getContentResolver().releasePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception e) { }
    }

    @JavascriptInterface
    public void pick() {
        act.runOnUiThread(() -> {
            try {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                pending = this;
                act.startActivityForResult(i, REQ);
            } catch (Exception e) { pending = null; reply(false, "這台裝置不能選資料夾"); }
        });
    }

    static boolean handle(int req, int res, Intent data) {
        if (req != REQ || pending == null) return false;
        NTMove f = pending; pending = null;
        if (res != Activity.RESULT_OK || data == null || data.getData() == null) { f.reply(false, "沒有選資料夾"); return true; }
        Uri u = data.getData(), old = f.tree();
        try { f.act.getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception e) { }
        if (old != null && !old.equals(u)) f.release(old);
        f.prefs().edit().putString("move_tree", u.toString()).apply();
        f.reply(true, f.name(u));
        return true;
    }

    private String name(Uri t) {
        try {
            Uri d = DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t));
            try (Cursor c = act.getContentResolver().query(d, new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
                if (c != null && c.moveToFirst()) return c.getString(0);
            }
        } catch (Exception e) { }
        return "資料夾";
    }

    @JavascriptInterface
    public void clear() { release(tree()); prefs().edit().remove("move_tree").apply(); }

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
            while (c.moveToNext() && out.length() < 5000) {
                String id = c.getString(0), nm = c.getString(1), mt = c.getString(2);
                if (nm == null || nm.startsWith(".")) continue;
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mt)) { if (depth < 8) walk(t, id, prefix + nm + "/", depth + 1, out); continue; }
                if (!nm.toLowerCase(java.util.Locale.ROOT).matches(".*\\.(pdf|sdocx|zip|goodnotes|note|ntb|one|onepkg)")) continue;
                JSONObject o = new JSONObject();
                o.put("id", id); o.put("path", prefix + nm);
                o.put("size", c.isNull(3) ? 0 : c.getLong(3)); o.put("t", c.isNull(4) ? 0 : c.getLong(4));
                out.put(o);
            }
        }
    }

    private void close() { try { if (in != null) in.close(); } catch (Exception e) { } in = null; inId = ""; inAt = 0; }

    @JavascriptInterface
    public synchronized String read(String id, double from) {
        Uri t = tree(); if (t == null || id == null) return "!";
        long at = (long) from;
        try {
            if (in == null || !id.equals(inId) || at != inAt) {
                close();
                in = act.getContentResolver().openInputStream(DocumentsContract.buildDocumentUriUsingTree(t, id));
                if (in == null) return "!";
                inId = id;
                while (inAt < at) { long k = in.skip(at - inAt); if (k <= 0) { close(); return "!"; } inAt += k; }
            }
            byte[] b = new byte[PART]; int n = 0, k;
            while (n < PART && (k = in.read(b, n, PART - n)) > 0) n += k;
            if (n == 0) { close(); return ""; }
            inAt += n;
            return Base64.encodeToString(b, 0, n, Base64.NO_WRAP);
        } catch (Exception e) { close(); return "!"; }
    }
}
