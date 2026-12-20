package tw.richard.notes;

import android.app.Activity;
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

import org.json.JSONObject;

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
