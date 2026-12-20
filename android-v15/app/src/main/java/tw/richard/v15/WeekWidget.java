package tw.richard.v15;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** 本週學習摘要：這週上了幾分鐘、幾堂、週一到週日哪幾天有學（點點）、學了哪些科目與主題。
 *  數字由網頁從上課紀錄算好送來；過了這週（週一 0 點）就歸零。 */
public class WeekWidget extends AppWidgetProvider {
    static final int[] DOT = {R.id.w_d1, R.id.w_d2, R.id.w_d3, R.id.w_d4, R.id.w_d5, R.id.w_d6, R.id.w_d7};

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); W.at(c, WeekWidget.class, W.midnight()); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, id); }

    static void draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_week);
        JSONObject wk = W.data(c).optJSONObject("week");
        boolean fresh = wk != null && System.currentTimeMillis() < wk.optLong("start") + 7L * 86400000L;
        int mins = fresh ? wk.optInt("mins") : 0, n = fresh ? wk.optInt("n") : 0;
        v.setTextViewText(R.id.w_big, mins >= 60 ? String.format(java.util.Locale.US, "%.1f", mins / 60f) : String.valueOf(mins));
        v.setTextViewText(R.id.w_unit, mins >= 60 ? "小時" : "分鐘");
        v.setTextViewText(R.id.w_n, n + " 堂課");
        JSONArray days = fresh ? wk.optJSONArray("days") : null;
        int today = W.weekday();
        for (int i = 0; i < 7; i++) {
            boolean on = days != null && days.optBoolean(i);
            v.setImageViewResource(DOT[i], on ? R.drawable.w_dot_on : (i + 1 == today ? R.drawable.w_dot_today : R.drawable.w_dot_off));
        }
        String sub = fresh ? wk.optString("subj") : "";
        String top = fresh ? wk.optString("top") : "";
        v.setTextViewText(R.id.w_subj, n == 0 ? "這週還沒上課，按快問或說話開始" : sub);
        v.setTextViewText(R.id.w_top, top);
        v.setViewVisibility(R.id.w_top, top.isEmpty() || W.h(m, id) < 150 ? View.GONE : View.VISIBLE);
        v.setOnClickPendingIntent(R.id.w_root, W.open(c, "w_week", 71));
        m.updateAppWidget(id, v);
    }
}
