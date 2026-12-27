package tw.richard.notes;

import android.app.Activity;
import android.content.Intent;
import android.os.CancellationSignal;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;

import org.json.JSONObject;

import java.util.Collections;

import java.util.concurrent.Executors;

/**
 * App 裡的 Google 登入（12/20 Richard：App 裡也要 Google 登入）。
 * 網頁版的 Google 登入在 App 裡不能用：App 網頁來源是 appassets.androidplatform.net，Google 不讓內嵌網頁登入（400 origin_mismatch）。
 * 改用 Android 系統的 Credential Manager 跳出帳號選單，拿到 Google ID token（對象＝網頁用戶端「MIX A web」，跟伺服器 /auth/google 驗的同一個），
 * 回呼網頁 window.__ntAuthResult(ok, token 或錯誤訊息)，網頁再交給伺服器換通行證。App 不保存 Google 密碼或權杖。
 * Google Cloud 專案 note-things-drive 要有這個套件＋簽章 SHA-1 的 Android 用戶端，否則會回「登入失敗」。
 */
public class NTAuth {
    static final String WEB_CLIENT_ID = "728866418475-m7dno0bq9hv88nf3kot4150eru8gsl8h.apps.googleusercontent.com";
    private final Activity act;
    private final WebView web;

    NTAuth(Activity act, WebView web) { this.act = act; this.web = web; }

    private void reply(boolean ok, String s) {
        final String js = "window.__ntAuthResult&&window.__ntAuthResult(" + ok + "," + JSONObject.quote(s == null ? "" : s) + ")";
        act.runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    @JavascriptInterface
    public boolean ok() { return true; }

    /* ===== 雲端硬碟授權（12/20 Richard：App 裡也要用自己的 Google 雲端硬碟）=====
       只要 drive.file（只看得到 App 自己建的檔案），用 Android 的 AuthorizationClient 拿存取權杖（約 1 小時），
       回呼 window.__ntDriveResult(ok, 權杖或錯誤訊息)；網頁的 mixa/drive.js 拿它呼叫 Drive API。第一次會跳「允許存取」畫面。 */
    static final int DRIVE_REQ = 7301;
    static NTAuth pending;

    /* 從其他 App 搬過來（12/27，app/move.js）：另外要一把唯讀的權杖，才看得到 Goodnotes、Notability 自動備份的資料夾。
       只有使用者按「連雲端硬碟」才要；回呼 window.__ntDriveReadResult，和上面那把分開。 */
    private boolean asking;   // 正在開著的授權畫面是要唯讀那把嗎

    private void driveReply(boolean read, boolean ok, String s) {
        final String f = read ? "window.__ntDriveReadResult" : "window.__ntDriveResult";
        final String js = f + "&&" + f + "(" + ok + "," + JSONObject.quote(s == null ? "" : s) + ")";
        act.runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    @JavascriptInterface
    public void drive(boolean interactive) { act.runOnUiThread(() -> startDrive(interactive, false)); }

    @JavascriptInterface
    public void driveRead(boolean interactive) { act.runOnUiThread(() -> startDrive(interactive, true)); }

    /* Google 的錯誤代碼（10＝這個安裝檔沒有登記在 Google 專案、7＝沒網路、16＝取消）：只寫 ApiException 看不出原因 */
    private static String code(Exception e) { return e instanceof com.google.android.gms.common.api.ApiException ? String.valueOf(((com.google.android.gms.common.api.ApiException) e).getStatusCode()) : e.getClass().getSimpleName(); }

    private void startDrive(boolean interactive, boolean read) {
        AuthorizationRequest req = AuthorizationRequest.builder()
                .setRequestedScopes(Collections.singletonList(new Scope("https://www.googleapis.com/auth/" + (read ? "drive.readonly" : "drive.file")))).build();
        Identity.getAuthorizationClient(act).authorize(req)
                .addOnSuccessListener(r -> {
                    if (r.hasResolution()) {
                        if (!interactive || r.getPendingIntent() == null) { driveReply(read, false, "需要先授權雲端硬碟"); return; }
                        pending = this; asking = read;
                        try { act.startIntentSenderForResult(r.getPendingIntent().getIntentSender(), DRIVE_REQ, null, 0, 0, 0); }
                        catch (Exception e) { driveReply(read, false, "無法開啟授權畫面"); }
                    } else driveReply(read, true, r.getAccessToken());
                })
                .addOnFailureListener(e -> driveReply(read, false, "雲端硬碟授權失敗（" + code(e) + "）"));
    }

    /** MainActivity.onActivityResult 先交給這裡；是雲端硬碟授權的結果就處理並回 true */
    static boolean handle(int req, int res, Intent data) {
        if (req != DRIVE_REQ || pending == null) return false;
        NTAuth a = pending; pending = null;
        try {
            AuthorizationResult r = Identity.getAuthorizationClient(a.act).getAuthorizationResultFromIntent(data);
            if (r.getAccessToken() != null) a.driveReply(a.asking, true, r.getAccessToken()); else a.driveReply(a.asking, false, "沒有拿到授權");
        } catch (Exception e) { a.driveReply(a.asking, false, res == Activity.RESULT_CANCELED ? "沒有授權雲端硬碟" : "雲端硬碟授權失敗（" + code(e) + "）"); }
        return true;
    }

    @JavascriptInterface
    public void google() { act.runOnUiThread(this::start); }

    private void start() {
        GetSignInWithGoogleOption opt = new GetSignInWithGoogleOption.Builder(WEB_CLIENT_ID).build();
        GetCredentialRequest req = new GetCredentialRequest.Builder().addCredentialOption(opt).build();
        CredentialManager.create(act).getCredentialAsync(act, req, new CancellationSignal(), Executors.newSingleThreadExecutor(),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse r) {
                        Credential c = r.getCredential();
                        if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                            try { reply(true, GoogleIdTokenCredential.createFrom(c.getData()).getIdToken()); }
                            catch (Exception e) { reply(false, "登入資料讀取失敗"); }
                        } else reply(false, "不支援的登入方式");
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) reply(false, "登入取消");
                        else if (e instanceof NoCredentialException) reply(false, "這台裝置沒有 Google 帳號，請先到系統設定加入");
                        else reply(false, "Google 登入失敗（" + e.getClass().getSimpleName() + "），可改用通行密碼");
                    }
                });
    }
}
