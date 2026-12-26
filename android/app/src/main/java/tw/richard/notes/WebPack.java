package tw.richard.notes;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.util.HashMap;
import java.util.Map;

import org.tukaani.xz.XZInputStream;

/**
 * APK 內建網頁的壓縮包（aec/pack_web.py 產生）：重複的內容只存一份，要用時照 pk/index.txt 把片段接回原檔。
 * 沒有 pk/index.txt（一般打包）就什麼都不做。
 */
class WebPack {
    interface Opener { InputStream open(String path) throws IOException; }

    final Opener src;
    final Map<String, String[]> index = new HashMap<>(); // 路徑 → {長度, 片段清單}

    WebPack(Opener o) {
        src = o;
        try (BufferedReader r = new BufferedReader(new InputStreamReader(o.open("pk/index.txt"), "UTF-8"))) {
            String s;
            while ((s = r.readLine()) != null) {
                String[] c = s.split("\t");
                if (c.length == 3) index.put(c[0], new String[] { c[1], c[2] });
            }
        } catch (Exception e) { }
    }

    /** 沒收在壓縮包裡就回 null */
    InputStream open(String path) {
        String[] e = index.get(path);
        return e == null ? null : new Joined(Long.parseLong(e[0]), e[1].split(" "));
    }

    /** 依序接起片段；available() 回報剩下的真正長度（WebView 用它當檔案大小） */
    class Joined extends InputStream {
        final String[] parts;
        long left;
        int next;
        InputStream cur;

        Joined(long size, String[] p) { left = size; parts = p; }

        @Override public int available() { return (int) Math.min(Integer.MAX_VALUE, left); }

        @Override public int read() throws IOException {
            byte[] b = new byte[1];
            return read(b, 0, 1) < 0 ? -1 : b[0] & 255;
        }

        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (len == 0) return 0;
            while (left > 0) {
                if (cur == null) {
                    if (next >= parts.length) throw new IOException("片段不夠");
                    String n = parts[next].substring(0, parts[next].indexOf(':'));
                    next++;
                    InputStream in = src.open("pk/" + n);
                    cur = n.endsWith(".x") ? new XZInputStream(in) : in;
                }
                int k = cur.read(b, off, len);
                if (k > 0) { left -= k; return k; }
                cur.close();
                cur = null;
            }
            return -1;
        }

        @Override public void close() throws IOException { left = 0; if (cur != null) { cur.close(); cur = null; } }
    }
}
