package tw.richard.v15;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

/** 一鍵快問（12/20 Richard「最最最重要」）：桌面按一下 → 直接開相機 → 拍完說出問題（可略過）→ 回到 App 直接用動畫教。
 *  相機與說話都在 MainActivity 處理（what＝quick），App 在背景同時開好，拍完回來就接著畫。 */
public class QuickWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, id); }

    static void draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_quick);
        boolean small = W.w(m, id) < 110;
        v.setViewVisibility(R.id.q_txt, small ? View.GONE : View.VISIBLE);
        v.setOnClickPendingIntent(R.id.q_root, W.open(c, "quick", 31));
        m.updateAppWidget(id, v);
    }
}
