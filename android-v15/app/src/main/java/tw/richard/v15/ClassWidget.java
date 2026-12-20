package tw.richard.v15;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.text.style.StyleSpan;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;

/** 今日課表：今天的課一列一堂，正在上的粗體標「上課中」，上完的變淡；今天沒課就顯示明天第一堂。
 *  每堂開始、結束時自動重畫（不叫醒手機）。 */
public class ClassWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { long nx = 0; for (int id : ids) nx = draw(c, m, id); W.at(c, ClassWidget.class, nx > 0 ? nx : W.midnight()); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, id); }

    static ArrayList<JSONObject> day(JSONArray a, int wd) {
        ArrayList<JSONObject> out = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) { JSONObject x = a.optJSONObject(i); if (x != null && x.optInt("d") == wd) out.add(x); }
        Collections.sort(out, (p, q) -> Integer.compare(W.min(p.optString("s")), W.min(q.optString("s"))));
        return out;
    }

    /** 回傳下一次要重畫的時間 */
    static long draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_class);
        JSONArray a = W.arr(W.data(c), "classes");
        int wd = W.weekday(), now = W.nowMin();
        ArrayList<JSONObject> t = day(a, wd);
        v.setTextViewText(R.id.k_day, W.WD[wd]);
        long next = 0;
        int rows = W.h(m, id) >= 150 ? 6 : 3;
        SpannableStringBuilder b = new SpannableStringBuilder();
        String head = "";
        if (a.length() == 0) {
            head = "還沒有課表";
            b.append("點這裡加入，或拍課表讓 AI 讀");
        } else if (t.isEmpty()) {
            head = "今天沒課";
            for (int k = 1; k <= 7; k++) {
                int d2 = (wd - 1 + k) % 7 + 1; ArrayList<JSONObject> t2 = day(a, d2);
                if (!t2.isEmpty()) { JSONObject x = t2.get(0); b.append(k == 1 ? "明天" : W.WD[d2]).append("第一堂　").append(x.optString("s")).append("　").append(x.optString("name")); break; }
            }
        } else {
            int shown = 0, first = 0;
            /* 上完的課太多時，從正在上／下一堂的前一堂開始列 */
            for (int i = 0; i < t.size(); i++) if (W.min(t.get(i).optString("e")) <= now) first = i; else break;
            first = Math.max(0, Math.min(first, t.size() - rows));
            int left = 0;
            for (int i = 0; i < t.size(); i++) {
                JSONObject x = t.get(i); int s = W.min(x.optString("s")), e = W.min(x.optString("e"));
                if (e < 0) e = s + 50;
                if (e > now) left++;
                if (s > now && (next == 0 || W.todayAt(s) < next)) next = W.todayAt(s);
                if (e > now && s <= now && (next == 0 || W.todayAt(e) < next)) next = W.todayAt(e);
                if (i < first || shown >= rows) continue;
                if (shown++ > 0) b.append('\n');
                int st = b.length();
                boolean on = s <= now && now < e, past = e <= now;
                b.append(x.optString("s")).append("　").append(x.optString("name"));
                String room = x.optString("room");
                if (!room.isEmpty()) b.append("　").append(room);
                if (on) b.append("　上課中");
                if (on) b.setSpan(new StyleSpan(Typeface.BOLD), st, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                if (past) b.setSpan(new ForegroundColorSpan(0x998A8A8E), st, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            }
            head = left == 0 ? "今天的課上完了" : "還有 " + left + " 堂";
        }
        v.setTextViewText(R.id.k_head, head);
        v.setTextViewText(R.id.k_list, b);
        v.setOnClickPendingIntent(R.id.k_root, W.open(c, "w_class", 61));
        m.updateAppWidget(id, v);
        return next;
    }
}
