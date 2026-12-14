package tw.richard.v15agent;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** 桌面小工具：上面是「接下來」那一件，中間今天的安排與習慣（寬的時候），下面三顆鍵：說話、打字、今天。
 *  內容由網頁算好交給 Agent.widget()；點任何地方都打開 App 並用動畫顯示。 */
public class AgentWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c, m, ids); }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, new int[]{id}); }

    static PendingIntent go(Context c, String what, int req) {
        return PendingIntent.getActivity(c, req, Agent.open(c, what, null), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void draw(Context c, AppWidgetManager m, int[] ids) {
        JSONObject s;
        try { s = new JSONObject(Agent.sp(c).getString("widget", "{}")); } catch (Exception e) { s = new JSONObject(); }
        for (int id : ids) {
            Bundle o = m.getAppWidgetOptions(id);
            int h = o == null ? 110 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110);
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_agent);
            JSONObject nx = s.optJSONObject("next");
            if (nx != null) {
                v.setTextViewText(R.id.w_time, nx.optString("time"));
                v.setTextViewText(R.id.w_title, nx.optString("title"));
                String day = nx.optString("day");
                int n = s.optInt("todayCount", 0);
                v.setTextViewText(R.id.w_sub, "今天".equals(day) ? (n > 1 ? "今天還有 " + n + " 件" : "今天") : day);
            } else {
                v.setTextViewText(R.id.w_time, "");
                v.setTextViewText(R.id.w_title, "沒有安排");
                v.setTextViewText(R.id.w_sub, "按說話，交代一件事");
            }
            /* 高度夠才列今天的其他事與習慣 */
            StringBuilder b = new StringBuilder();
            if (h >= 170) {
                JSONArray t = s.optJSONArray("today");
                if (t != null) for (int i = 1; i < Math.min(4, t.length()); i++) { JSONObject x = t.optJSONObject(i); b.append(x.optString("time")).append("  ").append(x.optString("title")).append('\n'); }
                JSONArray hb = s.optJSONArray("habits");
                if (hb != null) for (int i = 0; i < hb.length(); i++) { JSONObject x = hb.optJSONObject(i); b.append(x.optBoolean("ok") ? "已完成  " : "還沒做  ").append(x.optString("title")).append("（連續 ").append(x.optInt("streak")).append(" 天）\n"); }
            }
            v.setTextViewText(R.id.w_more, b.toString().trim());
            v.setViewVisibility(R.id.w_more, b.length() > 0 ? View.VISIBLE : View.GONE);
            v.setOnClickPendingIntent(R.id.w_main, go(c, "today", 11));
            v.setOnClickPendingIntent(R.id.w_mic, go(c, "voice", 12));
            v.setOnClickPendingIntent(R.id.w_kb, go(c, "type", 13));
            v.setOnClickPendingIntent(R.id.w_cam, go(c, "cam", 14));
            m.updateAppWidget(id, v);
        }
    }
}
