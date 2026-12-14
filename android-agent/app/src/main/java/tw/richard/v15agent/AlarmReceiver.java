package tw.richard.v15agent;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 提醒時間到：跳通知（點了打開 App 用動畫顯示這件事；可直接按「完成」或「10 分鐘後」）。也處理開機重排。 */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent in) {
        String a = in.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) { Agent.rearm(c); return; }
        String id = in.getStringExtra("id"), title = in.getStringExtra("title"), body = in.getStringExtra("body");
        if (id == null) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if ("tw.richard.v15agent.SNOOZE".equals(a)) {
            nm.cancel(id.hashCode());
            Agent.schedule(c, id, System.currentTimeMillis() + 10 * 60_000, title, body);
            return;
        }
        if ("tw.richard.v15agent.DONE".equals(a)) {
            nm.cancel(id.hashCode());
            Agent.forget(c, id);
            /* 網頁下次打開時把這件標成完成 */
            Agent.sp(c).edit().putString("done", Agent.sp(c).getString("done", "") + id + ",").apply();
            return;
        }
        Agent.forget(c, id);
        notify(c, id, title == null ? "提醒" : title, body == null ? "" : body);
    }

    static void notify(Context c, String id, String title, String body) {
        Agent.channel(c);
        int n = id.hashCode();
        PendingIntent open = PendingIntent.getActivity(c, n, Agent.open(c, "item", id), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent done = PendingIntent.getBroadcast(c, n + 1, new Intent(c, AlarmReceiver.class).setAction("tw.richard.v15agent.DONE").putExtra("id", id), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent snooze = PendingIntent.getBroadcast(c, n + 2, new Intent(c, AlarmReceiver.class).setAction("tw.richard.v15agent.SNOOZE").putExtra("id", id).putExtra("title", title).putExtra("body", body), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification no = new Notification.Builder(c, Agent.CH)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(title)
                .setContentText(body)
                .setContentIntent(open)
                .setAutoCancel(true)
                .setCategory(Notification.CATEGORY_REMINDER)
                .addAction(new Notification.Action.Builder(null, "完成", done).build())
                .addAction(new Notification.Action.Builder(null, "10 分鐘後", snooze).build())
                .build();
        try { c.getSystemService(NotificationManager.class).notify(n, no); } catch (SecurityException e) { }
    }
}
