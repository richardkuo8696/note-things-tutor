package tw.richard.v15agent;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONObject;

import java.util.Iterator;

/** 助理的原生部分：提醒排程（關掉 App 也會響）、通知、桌面小工具的資料。網頁那邊是 agent/agent.js 的 window.NativeAgent。 */
final class Agent {
    static final String CH = "agent_remind";
    static final String P = "agent";

    static SharedPreferences sp(Context c) { return c.getSharedPreferences(P, Context.MODE_PRIVATE); }

    static void channel(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, "提醒", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("助理幫你設的提醒、讀書計畫、習慣打卡");
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
        }
    }

    /** 排一個提醒：存起來（開機後要重排），再交給 AlarmManager。能用精準鬧鐘就用，不行就用允許省電時觸發的一般鬧鐘（可能晚幾分鐘）。 */
    static void schedule(Context c, String id, long at, String title, String body) {
        try {
            JSONObject all = new JSONObject(sp(c).getString("jobs", "{}"));
            JSONObject j = new JSONObject();
            j.put("at", at); j.put("title", title); j.put("body", body);
            all.put(id, j);
            sp(c).edit().putString("jobs", all.toString()).apply();
        } catch (Exception e) { }
        arm(c, id, at, title, body);
    }

    static PendingIntent pi(Context c, String id, String title, String body) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction("tw.richard.v15agent.REMIND").putExtra("id", id).putExtra("title", title).putExtra("body", body);
        return PendingIntent.getBroadcast(c, id.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void arm(Context c, String id, long at, String title, String body) {
        if (at <= System.currentTimeMillis() - 60_000) return;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent p = pi(c, id, title, body);
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
        }
    }

    static void cancel(Context c, String id) {
        try {
            JSONObject all = new JSONObject(sp(c).getString("jobs", "{}"));
            all.remove(id);
            sp(c).edit().putString("jobs", all.toString()).apply();
        } catch (Exception e) { }
        c.getSystemService(AlarmManager.class).cancel(pi(c, id, "", ""));
    }

    static void forget(Context c, String id) {
        try {
            JSONObject all = new JSONObject(sp(c).getString("jobs", "{}"));
            all.remove(id);
            sp(c).edit().putString("jobs", all.toString()).apply();
        } catch (Exception e) { }
    }

    /** 開機或更新 App 後把還沒到的提醒重排一次 */
    static void rearm(Context c) {
        try {
            JSONObject all = new JSONObject(sp(c).getString("jobs", "{}"));
            for (Iterator<String> it = all.keys(); it.hasNext(); ) {
                String id = it.next();
                JSONObject j = all.getJSONObject(id);
                arm(c, id, j.getLong("at"), j.optString("title"), j.optString("body"));
            }
        } catch (Exception e) { }
    }

    /** 網頁算好的小工具內容（接下來、今天、習慣）存起來並更新所有小工具 */
    static void widget(Context c, String json) {
        sp(c).edit().putString("widget", json == null ? "{}" : json).apply();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, AgentWidget.class));
        if (ids.length > 0) AgentWidget.draw(c, m, ids);
    }

    /** 打開 App 並請網頁做一件事（today、voice、type、item、done） */
    static Intent open(Context c, String what, String id) {
        Intent i = new Intent(c, MainActivity.class).setAction("tw.richard.v15agent.OPEN." + what).putExtra("what", what);
        if (id != null) i.putExtra("id", id);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return i;
    }
}
