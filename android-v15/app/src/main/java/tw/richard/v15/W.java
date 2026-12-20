package tw.richard.v15;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** 桌面學習小工具（12/20 Richard：一鍵快問、單字公式卡、考試倒數、今日課表、本週學習摘要）的共用部分。
 *  資料由網頁（app/phone-widgets.js）整理好交給 NativeAgent.widgets(json)，存在 Agent.sp 的 "wd"；
 *  天數、今天第幾堂這種跟時間有關的在這裡算，App 沒打開也會跟著日期變。 */
final class W {
    static final Class<?>[] ALL = {QuickWidget.class, CardWidget.class, ExamWidget.class, ClassWidget.class, WeekWidget.class};

    static JSONObject data(Context c) {
        try { return new JSONObject(Agent.sp(c).getString("wd", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static JSONArray arr(JSONObject o, String k) { JSONArray a = o.optJSONArray(k); return a == null ? new JSONArray() : a; }

    /** 網頁送來新資料：存起來、所有學習小工具重畫 */
    static void save(Context c, String json) {
        Agent.sp(c).edit().putString("wd", json == null ? "{}" : json).apply();
        try { Agent.sp(c).edit().putBoolean("quick_voice", new JSONObject(json).optBoolean("quickVoice", true)).apply(); } catch (Exception e) { }
        refreshAll(c);
    }

    static void refreshAll(Context c) { for (Class<?> k : ALL) refresh(c, k); }

    static void refresh(Context c, Class<?> k) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
        if (ids.length == 0) return;
        c.sendBroadcast(new Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE).setComponent(new ComponentName(c, k)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids));
    }

    /** 點小工具打開 App 做某件事（quick＝直接開相機） */
    static PendingIntent open(Context c, String what, int req) {
        return PendingIntent.getActivity(c, req, Agent.open(c, what, null), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** 小工具自己的按鈕（翻卡、下一張） */
    static PendingIntent self(Context c, Class<?> k, String action, int req) {
        Intent i = new Intent(c, k).setAction(action);
        return PendingIntent.getBroadcast(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static int h(AppWidgetManager m, int id) { Bundle o = m.getAppWidgetOptions(id); return o == null ? 110 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110); }
    static int w(AppWidgetManager m, int id) { Bundle o = m.getAppWidgetOptions(id); return o == null ? 180 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 180); }

    /** 到某個時間點再重畫一次（下一堂課開始／結束、半夜換日）：不叫醒手機，螢幕亮著時才送 */
    static void at(Context c, Class<?> k, long t) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            Intent i = new Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE).setComponent(new ComponentName(c, k)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            PendingIntent p = PendingIntent.getBroadcast(c, 900 + k.getSimpleName().hashCode() % 50, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            c.getSystemService(AlarmManager.class).set(AlarmManager.RTC, t, p);
        } catch (Exception e) { }
    }

    static long midnight() {
        Calendar k = Calendar.getInstance();
        k.add(Calendar.DAY_OF_MONTH, 1); k.set(Calendar.HOUR_OF_DAY, 0); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 5); k.set(Calendar.MILLISECOND, 0);
        return k.getTimeInMillis();
    }

    /** 今天 0 點起算的天數差（"2027-01-12" → 還有幾天；格式不對回 Integer.MIN_VALUE） */
    static int daysTo(String ymd) {
        try {
            String[] p = ymd.split("-");
            Calendar t = Calendar.getInstance(); t.set(Calendar.HOUR_OF_DAY, 12); t.set(Calendar.MINUTE, 0); t.set(Calendar.SECOND, 0); t.set(Calendar.MILLISECOND, 0);
            Calendar d = (Calendar) t.clone(); d.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]));
            return Math.round((d.getTimeInMillis() - t.getTimeInMillis()) / 86400000f);
        } catch (Exception e) { return Integer.MIN_VALUE; }
    }

    /** 星期：1＝週一 … 7＝週日 */
    static int weekday() { int d = Calendar.getInstance().get(Calendar.DAY_OF_WEEK); return d == Calendar.SUNDAY ? 7 : d - 1; }
    static final String[] WD = {"", "週一", "週二", "週三", "週四", "週五", "週六", "週日"};

    /** "08:10" → 從今天 0 點起的分鐘數 */
    static int min(String hm) { try { String[] p = hm.trim().split(":"); return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]); } catch (Exception e) { return -1; } }
    static int nowMin() { Calendar k = Calendar.getInstance(); return k.get(Calendar.HOUR_OF_DAY) * 60 + k.get(Calendar.MINUTE); }
    static long todayAt(int m) { Calendar k = Calendar.getInstance(); k.set(Calendar.HOUR_OF_DAY, m / 60); k.set(Calendar.MINUTE, m % 60); k.set(Calendar.SECOND, 2); k.set(Calendar.MILLISECOND, 0); return k.getTimeInMillis(); }

    static String md(String ymd) { try { String[] p = ymd.split("-"); return Integer.parseInt(p[1]) + "/" + Integer.parseInt(p[2]); } catch (Exception e) { return ymd; } }
}
