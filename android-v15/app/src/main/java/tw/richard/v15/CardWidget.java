package tw.richard.v15;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** 單字／公式卡：點卡片翻面（正面→背面），右下「下一張」。卡片在 App 的「桌面小工具」頁加（手打、貼上一串、拍照辨識、從最近的課產生）。 */
public class CardWidget extends AppWidgetProvider {
    static final String FLIP = "tw.richard.v15.W_CARD_FLIP", NEXT = "tw.richard.v15.W_CARD_NEXT";

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, id); }

    @Override
    public void onReceive(Context c, Intent in) {
        String a = in.getAction();
        SharedPreferences sp = Agent.sp(c);
        if (FLIP.equals(a)) { sp.edit().putBoolean("card_back", !sp.getBoolean("card_back", false)).apply(); W.refresh(c, CardWidget.class); return; }
        if (NEXT.equals(a)) { sp.edit().putInt("card_i", sp.getInt("card_i", 0) + 1).putBoolean("card_back", false).apply(); W.refresh(c, CardWidget.class); return; }
        super.onReceive(c, in);
    }

    static void draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_card);
        JSONArray cards = W.arr(W.data(c), "cards");
        SharedPreferences sp = Agent.sp(c);
        int n = cards.length();
        if (n == 0) {
            v.setTextViewText(R.id.c_tag, "單字／公式卡");
            v.setTextViewText(R.id.c_main, "還沒有卡片");
            v.setTextViewText(R.id.c_sub, "點這裡加入：手打、貼上，或拍講義讓 AI 做");
            v.setViewVisibility(R.id.c_sub, View.VISIBLE);
            v.setViewVisibility(R.id.c_next, View.GONE);
            v.setTextViewText(R.id.c_pos, "");
            v.setOnClickPendingIntent(R.id.c_card, W.open(c, "w_card", 41));
        } else {
            int i = ((sp.getInt("card_i", 0) % n) + n) % n;
            boolean back = sp.getBoolean("card_back", false);
            JSONObject k = cards.optJSONObject(i);
            String f = k == null ? "" : k.optString("f"), b = k == null ? "" : k.optString("b");
            v.setTextViewText(R.id.c_tag, back ? "背面" : (k != null && !k.optString("t").isEmpty() ? k.optString("t") : "正面"));
            v.setTextViewText(R.id.c_main, back ? b : f);
            v.setTextViewText(R.id.c_sub, back ? f : "點一下看答案");
            v.setViewVisibility(R.id.c_sub, View.VISIBLE);
            v.setTextViewText(R.id.c_pos, (i + 1) + " / " + n);
            v.setViewVisibility(R.id.c_next, View.VISIBLE);
            v.setOnClickPendingIntent(R.id.c_card, W.self(c, CardWidget.class, FLIP, 42));
            v.setOnClickPendingIntent(R.id.c_next, W.self(c, CardWidget.class, NEXT, 43));
        }
        v.setOnClickPendingIntent(R.id.c_edit, W.open(c, "w_card", 44));
        m.updateAppWidget(id, v);
    }
}
