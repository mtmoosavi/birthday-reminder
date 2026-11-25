package com.mtmoosavi.birthdayreminder;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.work.*;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.tasks.Tasks;
import org.json.JSONObject;
import java.io.File;
import java.io.IOException;
import java.security.MessageDigest;
import java.util.concurrent.TimeUnit;

public final class DriveBackupWorker extends Worker {
    static final String AUTO = "drive-backup-periodic-v1";
    static final String MANUAL = "drive-backup-manual-v1";
    private static final long DAY = 86_400_000L;

    public DriveBackupWorker(@NonNull Context context, @NonNull WorkerParameters params) { super(context, params); }

    static DriveApi api(Context context, String account, DriveApi.Cancelled stop, DriveApi.Progress progress) throws Exception {
        try {
            var result = Tasks.await(Identity.getAuthorizationClient(context)
                .authorize(DriveAuthorizationActivity.request(account)), 25, TimeUnit.SECONDS);
            if (result.hasResolution() || result.getAccessToken() == null)
                throw new DriveApi.Failure("authorization", false);
            return new DriveApi(result.getAccessToken(), stop, progress);
        } catch (java.util.concurrent.ExecutionException error) {
            if (error.getCause() instanceof com.google.android.gms.common.api.ApiException) {
                int status = ((com.google.android.gms.common.api.ApiException) error.getCause()).getStatusCode();
                if (status == 7 || status == 8 || status == 15) throw new DriveApi.Failure("network", true);
            }
            throw new DriveApi.Failure("authorization", false);
        } catch (java.util.concurrent.TimeoutException error) { throw new DriveApi.Failure("network", true); }
    }

    static void schedule(Context context, JSONObject config) {
        WorkManager work = WorkManager.getInstance(context);
        int interval = config.optInt("schedule");
        if (interval == 0 || !config.has("key") || config.optBoolean("needsAuth") || config.optBoolean("paused")) {
            work.cancelUniqueWork(AUTO);
            return;
        }
        long jitter = 60 + (config.optString("source").hashCode() & Integer.MAX_VALUE) % (6 * 60);
        Constraints constraints = new Constraints.Builder()
            .setRequiredNetworkType(config.optBoolean("metered") ? NetworkType.CONNECTED : NetworkType.UNMETERED)
            .setRequiresBatteryNotLow(true).build();
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(DriveBackupWorker.class, interval, TimeUnit.DAYS)
            .setConstraints(constraints).setInitialDelay(jitter, TimeUnit.MINUTES)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 120 + jitter % 121, TimeUnit.SECONDS).build();
        work.enqueueUniquePeriodicWork(AUTO, ExistingPeriodicWorkPolicy.UPDATE, request);
    }

    static void manual(Context context) {
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(DriveBackupWorker.class)
            .setInputData(new Data.Builder().putBoolean("manual", true).build())
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS).build();
        WorkManager.getInstance(context).enqueueUniqueWork(MANUAL, ExistingWorkPolicy.KEEP, request);
    }

    @Override @NonNull public Result doWork() {
        boolean manual = getInputData().getBoolean("manual", false);
        if (!DriveVault.LOCK.tryLock()) return boundedRetry();
        try {
            DriveVault vault = new DriveVault(getApplicationContext());
            JSONObject config = vault.load();
            if (!config.has("account") || !config.has("key") || config.optBoolean("needsAuth") ||
                config.optBoolean("paused") || (!manual && config.optInt("schedule") == 0)) return Result.success();
            long now = System.currentTimeMillis();
            if (!manual && now - config.optLong("lastVerified") < DAY * config.optInt("schedule"))
                return Result.success();
            if (!config.has("ready") && !config.has("pending") && !config.optBoolean("cleanup")) return Result.success();
            config.put("lastAttempt", now).put("status", "working");
            vault.save(config);
            try {
                boolean notification = false;
                if (manual) {
                    try { setForegroundAsync(foreground(0)).get(10, TimeUnit.SECONDS); notification = true; }
                    catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException ignored) {}
                }
                boolean showProgress = notification;
                Log.i("DriveBackup", "job retryCount=" + getRunAttemptCount());
                DriveApi api = api(getApplicationContext(), config.getString("account"), this::isStopped, bytes -> {
                    setProgressAsync(new Data.Builder().putLong("bytes", bytes).build());
                    if (showProgress) setForegroundAsync(foreground(bytes));
                });
                runBackup(vault, config, api);
                return Result.success();
            } catch (Exception error) {
                String code = error instanceof DriveApi.Failure ? ((DriveApi.Failure) error).code :
                    error instanceof IOException ? "network_or_storage" : "drive_error";
                boolean retry = error instanceof DriveApi.Failure ? ((DriveApi.Failure) error).retry :
                    error instanceof IOException;
                if (isStopped()) return Result.failure();
                config.put("status", code);
                if ("authorization".equals(code)) config.put("needsAuth", true);
                vault.save(config);
                if ("authorization".equals(code)) schedule(getApplicationContext(), config);
                return retry ? boundedRetry() : Result.failure();
            }
        } catch (Exception error) { return Result.failure(); }
        finally { DriveVault.LOCK.unlock(); }
    }

    private Result boundedRetry() { return getRunAttemptCount() < 3 ? Result.retry() : Result.failure(); }

    private ForegroundInfo foreground(long transferred) {
        Context context = getApplicationContext();
        String name = context.getString(R.string.drive_backup_work);
        if (Build.VERSION.SDK_INT >= 26)
            context.getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel("drive_backup", name, NotificationManager.IMPORTANCE_LOW));
        Notification notification = new NotificationCompat.Builder(context, "drive_backup")
            .setSmallIcon(R.drawable.ic_stat_birthday).setContentTitle(name)
            .setContentText((transferred / (1024 * 1024)) + " MiB")
            .setOngoing(true).addAction(android.R.drawable.ic_menu_close_clear_cancel,
                context.getString(android.R.string.cancel), WorkManager.getInstance(context).createCancelPendingIntent(getId()))
            .build();
        return Build.VERSION.SDK_INT >= 29 ? new ForegroundInfo(30230, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC) :
            new ForegroundInfo(30230, notification);
    }

    static void runBackup(DriveVault vault, JSONObject config, DriveApi api) throws Exception {
        JSONObject pending = config.optJSONObject("pending");
        String ready = config.optString("ready");
        if (!ready.isEmpty() && config.optString("readyHash").equals(config.optString("lastHash")) && pending == null) {
            config.remove("ready");
            config.put("status", "unchanged");
            vault.save(config);
            ready = "";
        }
        byte[] key = DriveVault.decode(config.getString("key"));
        String keyTag = DriveBundle.hex(MessageDigest.getInstance("SHA-256").digest(key)).substring(0, 32);
        if (pending == null && !ready.isEmpty()) {
            pending = new JSONObject().put("id", api.reserve()).put("generation", ready)
                .put("hash", config.getString("readyHash"));
            config.put("pending", pending).remove("ready");
            vault.save(config);
        }

        if (pending != null) {
            String generation = pending.getString("generation");
            File bundle = vault.file(generation + ".bundle");
            DriveBundle.verify(bundle, key, config.getString("source"), generation);
            DriveUpload.verifyAndPublish(api, config.getString("source"), keyTag, pending, bundle, () -> vault.save(config),
                () -> { vault.space(bundle.length()); return vault.file("readback"); });
            config.put("lastVerified", System.currentTimeMillis()).put("lastHash", pending.getString("hash"))
                .put("cleanup", true).put("status", "verified").remove("pending");
            vault.save(config);
        }

        if (config.optBoolean("cleanup")) {
            for (JSONObject expired : DriveApi.expired(api.list(), config.getString("source"), keyTag)) {
                api.check();
                api.delete(expired);
            }
            config.put("cleanup", false).put("status", "verified");
        }
        if ("working".equals(config.optString("status"))) config.put("status", "unchanged");
        vault.save(config);
        vault.sweep(config);
    }
}
