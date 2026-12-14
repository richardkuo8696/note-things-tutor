package tw.richard.v15agent;

import android.app.PendingIntent;
import android.service.quicksettings.TileService;

/** 快速設定（下拉通知列）的「問老師」：點一下直接打開語音 */
public class AskTile extends TileService {
    @Override
    public void onClick() {
        PendingIntent p = PendingIntent.getActivity(this, 21, Agent.open(this, "voice", null), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (android.os.Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(p);
        else startActivityAndCollapse(Agent.open(this, "voice", null));
    }
}
