package com.mtmoosavi.birthdayreminder;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.util.Log;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.common.api.ApiException;
import java.util.Collections;

public final class DriveAuthorizationActivity extends Activity {
    static final String EMAIL = "account";
    static final String SCOPE = "https://www.googleapis.com/auth/drive.appdata";
    private String email;

    static AuthorizationRequest request(String email) {
        return AuthorizationRequest.builder().setAccount(new Account(email, "com.google"))
            .setRequestedScopes(Collections.singletonList(new Scope(SCOPE))).build();
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) { email = state.getString(EMAIL); return; }
        email = getIntent().getStringExtra(EMAIL);
        if (email != null) { authorize(); return; }
        try {
            startActivityForResult(AccountManager.newChooseAccountIntent(null, null,
                new String[]{"com.google"}, null, null, null, null), 1);
        } catch (Exception error) { fail("google_unavailable"); }
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString(EMAIL, email);
    }

    private void authorize() {
        Identity.getAuthorizationClient(this).authorize(request(email))
            .addOnSuccessListener(result -> {
                if (!result.hasResolution()) {
                    if (result.getAccessToken() != null) success(); else fail("authorization");
                    return;
                }
                try {
                    startIntentSenderForResult(result.getPendingIntent().getIntentSender(), 2,
                        null, 0, 0, 0);
                } catch (Exception error) { fail("authorization"); }
            }).addOnFailureListener(error -> authorizationFailure(error));
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == 1) {
            if (resultCode != RESULT_OK || data == null) { fail("cancelled"); return; }
            email = data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
            if (email == null) fail("authorization"); else authorize();
        } else if (requestCode == 2) {
            if (data == null) {
                Log.w("DriveBackup", "Authorization returned no result, resultCode=" + resultCode);
                fail("authorization");
                return;
            }
            try {
                if (Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(data)
                    .getAccessToken() != null) success(); else fail("authorization");
            } catch (Exception error) { authorizationFailure(error); }
        }
    }

    private void authorizationFailure(Exception error) {
        if (error instanceof ApiException) {
            int status = ((ApiException) error).getStatusCode();
            Log.w("DriveBackup", "Authorization status=" + status);
            fail(status == 16 ? "cancelled" : status == 10 ? "configuration" : status == 8 ? "google_internal" : "authorization");
        } else {
            Log.w("DriveBackup", "Authorization failed: " + error.getClass().getSimpleName());
            fail("authorization");
        }
    }

    private void success() {
        setResult(RESULT_OK, new Intent().putExtra(EMAIL, email));
        finish();
    }

    private void fail(String code) {
        setResult(RESULT_CANCELED, new Intent().putExtra("code", code));
        finish();
    }
}
