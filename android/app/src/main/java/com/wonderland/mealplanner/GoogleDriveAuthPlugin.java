package com.wonderland.mealplanner;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

/**
 * Native Google Drive AppData OAuth plugin using Google Play Services AuthorizationClient.
 * Works directly with the shared Google account on Android devices — zero Firebase or Supabase required.
 */
@CapacitorPlugin(name = "GoogleDriveAuth")
public class GoogleDriveAuthPlugin extends Plugin {
    private static final String DEFAULT_SCOPE = "https://www.googleapis.com/auth/drive.appdata";

    private ActivityResultLauncher<IntentSenderRequest> authResolutionLauncher;
    private PluginCall pendingAuthCall;

    @Override
    public void load() {
        super.load();
        if (getActivity() != null) {
            authResolutionLauncher = getActivity().registerForActivityResult(
                new ActivityResultContracts.StartIntentSenderForResult(),
                result -> {
                    PluginCall call = pendingAuthCall;
                    pendingAuthCall = null;
                    if (call == null) return;

                    Activity activity = getActivity();
                    Intent data = result.getData();

                    if (activity == null || data == null) {
                        JSObject res = new JSObject();
                        res.put("granted", false);
                        res.put("error", "Google sign-in was cancelled.");
                        call.resolve(res);
                        return;
                    }

                    try {
                        AuthorizationResult authResult = Identity.getAuthorizationClient(activity)
                            .getAuthorizationResultFromIntent(data);
                        String token = authResult.getAccessToken();
                        JSObject res = new JSObject();
                        res.put("granted", token != null && !token.isEmpty());
                        if (token != null) {
                            res.put("accessToken", token);
                        } else {
                            res.put("error", "No access token returned by Google.");
                        }
                        call.resolve(res);
                    } catch (ApiException e) {
                        JSObject res = new JSObject();
                        res.put("granted", false);
                        res.put("error", "Google sign-in error (" + e.getStatusCode() + "): " + e.getMessage());
                        call.resolve(res);
                    }
                }
            );
        }
    }

    @PluginMethod
    public void authorize(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            JSObject res = new JSObject();
            res.put("granted", false);
            res.put("error", "Activity unavailable");
            call.resolve(res);
            return;
        }

        boolean interactive = call.getBoolean("interactive", true);
        String scopeStr = call.getString("scope", DEFAULT_SCOPE);

        AuthorizationRequest request = AuthorizationRequest.builder()
            .setRequestedScopes(Collections.singletonList(new Scope(scopeStr)))
            .build();

        Identity.getAuthorizationClient(activity)
            .authorize(request)
            .addOnSuccessListener(authResult -> {
                if (authResult.hasResolution()) {
                    if (!interactive) {
                        JSObject res = new JSObject();
                        res.put("granted", false);
                        res.put("error", "User consent required");
                        call.resolve(res);
                        return;
                    }
                    try {
                        if (authResult.getPendingIntent() != null && authResolutionLauncher != null) {
                            pendingAuthCall = call;
                            IntentSenderRequest intentSenderRequest = new IntentSenderRequest.Builder(
                                authResult.getPendingIntent().getIntentSender()
                            ).build();
                            authResolutionLauncher.launch(intentSenderRequest);
                        } else {
                            JSObject res = new JSObject();
                            res.put("granted", false);
                            res.put("error", "Missing Google consent PendingIntent or launcher");
                            call.resolve(res);
                        }
                    } catch (Exception e) {
                        pendingAuthCall = null;
                        JSObject res = new JSObject();
                        res.put("granted", false);
                        res.put("error", "Could not open Google sign-in sheet: " + e.getMessage());
                        call.resolve(res);
                    }
                } else {
                    String token = authResult.getAccessToken();
                    JSObject res = new JSObject();
                    res.put("granted", token != null && !token.isEmpty());
                    if (token != null) {
                        res.put("accessToken", token);
                    }
                    call.resolve(res);
                }
            })
            .addOnFailureListener(e -> {
                JSObject res = new JSObject();
                res.put("granted", false);
                res.put("error", "Google Drive authorization failed: " + e.getMessage());
                call.resolve(res);
            });
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        JSObject res = new JSObject();
        res.put("signedOut", true);
        call.resolve(res);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject res = new JSObject();
        res.put("signedIn", false);
        call.resolve(res);
    }
}
