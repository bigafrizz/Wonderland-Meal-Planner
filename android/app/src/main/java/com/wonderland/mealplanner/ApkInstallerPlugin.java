package com.wonderland.mealplanner;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Downloads a GitHub Release APK to app external files and launches Android's native package installer.
 */
@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String urlStr = call.getString("url");
        String fileName = call.getString("fileName", "Wonderland-Meal-Planner-update.apk");

        if (urlStr == null || urlStr.trim().isEmpty()) {
            call.reject("Missing APK download URL");
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        // On Android 8+, ensure app is allowed to request package installs
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.getPackageManager().canRequestPackageInstalls()) {
            Intent permIntent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + activity.getPackageName())
            );
            permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(permIntent);
            call.reject("Please enable 'Allow from this source' for Wonderland Meal Planner, then tap Download & Install again.");
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                emitProgress(5, "Connecting to GitHub...");
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.connect();

                int responseCode = conn.getResponseCode();
                if (responseCode < 200 || responseCode >= 300) {
                    call.reject("Download failed with HTTP " + responseCode);
                    return;
                }

                long contentLength = conn.getContentLengthLong();
                File downloadsDir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (downloadsDir == null) {
                    downloadsDir = activity.getCacheDir();
                }
                if (!downloadsDir.exists()) {
                    downloadsDir.mkdirs();
                }

                String safeName = fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
                if (!safeName.endsWith(".apk")) {
                    safeName = safeName + ".apk";
                }
                File apkFile = new File(downloadsDir, safeName);

                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(apkFile)) {
                    byte[] buffer = new byte[8192];
                    long totalRead = 0;
                    int bytesRead;
                    int lastPercent = 5;

                    while ((bytesRead = in.read(buffer)) != -1) {
                        out.write(buffer, 0, bytesRead);
                        totalRead += bytesRead;
                        if (contentLength > 0) {
                            int pct = (int) Math.min(98, (totalRead * 100L) / contentLength);
                            if (pct >= lastPercent + 4) {
                                lastPercent = pct;
                                emitProgress(pct, "Downloading update... " + pct + "%");
                            }
                        }
                    }
                    out.flush();
                }

                emitProgress(100, "Launching Android installer...");

                Uri apkUri = FileProvider.getUriForFile(
                    activity,
                    activity.getPackageName() + ".fileprovider",
                    apkFile
                );

                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                activity.runOnUiThread(() -> {
                    try {
                        activity.startActivity(installIntent);
                        JSObject res = new JSObject();
                        res.put("started", true);
                        call.resolve(res);
                    } catch (Exception e) {
                        call.reject("Could not open installer: " + e.getMessage());
                    }
                });
            } catch (Exception e) {
                call.reject("APK download error: " + e.getMessage());
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        }).start();
    }

    private void emitProgress(int progress, String status) {
        JSObject data = new JSObject();
        data.put("progress", progress);
        data.put("status", status);
        notifyListeners("downloadProgress", data);
    }
}
