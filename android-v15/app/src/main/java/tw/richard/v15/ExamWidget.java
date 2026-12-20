package tw.richard.v15;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;

/** 考試倒數：最近一場的天數放大，高度夠再列後面幾場。天數在這裡算，半夜自動換日。 */
public class ExamWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); W.at(c, ExamWidget.class, W.midnight()); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, id); }

    static void draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_exam);
        JSONArray a = W.arr(W.data(c), "exams");
        ArrayList<Object[]> up = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i); if (e == null) continue;
            int d = W.daysTo(e.optString("date"));
            if (d == Integer.MIN_VALUE || d < 0) continue;
            up.add(new Object[]{d, e.optString("name"), e.optString("date"), e.optString("time")});
        }
        Collections.sort(up, (x, y) -> Integer.compare((Integer) x[0], (Integer) y[0]));
        if (up.isEmpty()) {
            v.setTextViewText(R.id.e_num, "");
            v.setViewVisibility(R.id.e_unit, View.GONE);
            v.setTextViewText(R.id.e_name, "還沒有考試");
            v.setTextViewText(R.id.e_date, "點這裡加入，或拍考程表讓 AI 讀");
            v.setViewVisibility(R.id.e_more, View.GONE);
        } else {
            Object[] f = up.get(0);
            int d = (Integer) f[0];
            v.setTextViewText(R.id.e_num, d == 0 ? "今天" : String.valueOf(d));
            v.setViewVisibility(R.id.e_unit, d == 0 ? View.GONE : View.VISIBLE);
            v.setTextViewText(R.id.e_name, (String) f[1]);
            String t = (String) f[3];
            v.setTextViewText(R.id.e_date, W.md((String) f[2]) + (t.isEmpty() ? "" : "  " + t));
            StringBuilder b = new StringBuilder();
            if (W.h(m, id) >= 150) for (int i = 1; i < Math.min(5, up.size()); i++) {
                Object[] x = up.get(i); int dd = (Integer) x[0];
                b.append(dd == 0 ? "今天" : dd + " 天").append("　").append((String) x[1]).append("　").append(W.md((String) x[2])).append('\n');
            }
            v.setTextViewText(R.id.e_more, b.toString().trim());
            v.setViewVisibility(R.id.e_more, b.length() > 0 ? View.VISIBLE : View.GONE);
        }
        v.setOnClickPendingIntent(R.id.e_root, W.open(c, "w_exam", 51));
        m.updateAppWidget(id, v);
    }
}
