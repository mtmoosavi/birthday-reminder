package com.mtmoosavi.birthdayreminder;

import android.app.Activity;
import android.content.Intent;
import android.text.InputType;
import android.util.Base64;
import android.widget.EditText;
import androidx.activity.result.ActivityResult;
import androidx.appcompat.app.AlertDialog;
import androidx.work.WorkInfo;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "DriveBackup")
public final class DriveBackupPlugin extends Plugin {
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final AtomicBoolean cancelled = new AtomicBoolean();
    private volatile boolean transferring;
    private Capture capture;
    private Restore restore;

    private static final class Capture implements Closeable {
        final File target;
        final FileOutputStream file;
        final DataOutputStream out;
        final String generation;
        final int[] lengths;
        final MessageDigest hash;
        final boolean safety;
        int index;
        Capture(File target, byte[] key, JSONObject manifest, boolean safety) throws Exception {
            this.target = target;
            this.safety = safety;
            generation = manifest.getString("generation");
            lengths = DriveBundle.lengths(manifest);
            hash = MessageDigest.getInstance("SHA-256");
            hash.update(manifest.getJSONObject("data").toString().getBytes(StandardCharsets.UTF_8));
            file = new FileOutputStream(target);
            try {
                out = DriveBundle.write(file, key);
                DriveBundle.header(out, manifest);
            } catch (Exception error) { file.close(); target.delete(); throw error; }
        }
        void append(byte[] bytes) throws Exception {
            if (index >= lengths.length || lengths[index] != bytes.length) throw new IOException("invalid_backup");
            hash.update(java.nio.ByteBuffer.allocate(4).putInt(bytes.length).array());
            hash.update(bytes);
            out.write(bytes);
            index++;
        }
        void finish() throws Exception {
            if (index != lengths.length) throw new IOException("invalid_backup");
            out.close();
            try (RandomAccessFile sync = new RandomAccessFile(target, "rw")) { sync.getFD().sync(); }
            if (target.length() > DriveBundle.MAX) throw new IOException("too_large");
        }
        @Override public void close() {
            try { out.close(); } catch (IOException ignored) {}
            target.delete();
        }
    }

    private static final class Restore implements Closeable {
        final File file;
        final byte[] key;
        final DataInputStream stream;
        final int[] lengths;
        int index;
        Restore(File file, byte[] key, JSONObject manifest) throws Exception {
            this.file = file;
            this.key = key;
            lengths = DriveBundle.lengths(manifest);
            stream = DriveBundle.read(new FileInputStream(file), key);
            try { DriveBundle.header(stream); }
            catch (Exception error) { stream.close(); throw error; }
        }
        @Override public void close() {
            try { stream.close(); } catch (IOException ignored) {}
            java.util.Arrays.fill(key, (byte) 0);
            file.delete();
        }
    }

    private interface Run { void run(DriveVault vault, JSONObject config) throws Exception; }

    private void locked(PluginCall call, Run action) {
        io.submit(() -> {
            if (!DriveVault.LOCK.tryLock()) { call.reject("busy", "busy"); return; }
            try {
                DriveVault vault = new DriveVault(getContext());
                JSONObject config = vault.load();
                try { action.run(vault, config); }
                catch (DriveApi.Failure error) {
                    if ("authorization".equals(error.code) && config.has("account")) {
                        config.put("needsAuth", true);
                        vault.save(config);
                        DriveBackupWorker.schedule(getContext(), config);
                    }
                    throw error;
                }
            } catch (Exception error) { reject(call, error); }
            finally { DriveVault.LOCK.unlock(); }
        });
    }

    private static void reject(PluginCall call, Exception error) {
        String code = error instanceof DriveApi.Failure ? ((DriveApi.Failure) error).code :
            error instanceof IOException ? error.getMessage() : "drive_error";
        if (code == null || !code.matches("[a-z_]{3,32}")) code = "network_or_storage";
        call.reject(code, code);
    }

    private DriveApi api(JSONObject config) throws Exception {
        if (!config.has("account")) throw new DriveApi.Failure("authorization", false);
        return DriveBackupWorker.api(getContext(), config.getString("account"), cancelled::get, bytes -> {
            JSObject event = new JSObject();
            event.put("bytes", bytes);
            notifyListeners("progress", event);
        });
    }

    @PluginMethod public void status(PluginCall call) {
        io.submit(() -> {
            JSObject response = new JSObject();
            try {
                List<WorkInfo> jobs = WorkManager.getInstance(getContext()).getWorkInfosForUniqueWork(DriveBackupWorker.MANUAL)
                    .get(3, TimeUnit.SECONDS);
                for (WorkInfo job : jobs) {
                    if (!job.getState().isFinished()) {
                        response.put("queued", true);
                        response.put("bytes", job.getProgress().getLong("bytes", 0));
                    }
                }
                if (!DriveVault.LOCK.tryLock()) { response.put("busy", true); call.resolve(response); return; }
                try {
                    DriveVault vault = new DriveVault(getContext());
                    JSONObject config = vault.load();
                    for (String field : new String[]{"account", "schedule", "metered", "lastVerified", "lastAttempt", "status",
                        "needsAuth", "paused"}) if (config.has(field)) response.put(field, config.get(field));
                    response.put("hasKey", config.has("key"));
                    response.put("hasSafety", vault.file("safety.bundle").isFile());
                    call.resolve(response);
                } finally { DriveVault.LOCK.unlock(); }
            } catch (Exception error) { reject(call, error); }
        });
    }

    @PluginMethod public void connect(PluginCall call) {
        locked(call, (vault, config) -> {
            Intent intent = new Intent(getContext(), DriveAuthorizationActivity.class);
            if (config.has("account")) intent.putExtra(DriveAuthorizationActivity.EMAIL, config.getString("account"));
            getActivity().runOnUiThread(() -> startActivityForResult(call, intent, "authorized"));
        });
    }

    @ActivityCallback private void authorized(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null) {
            String reason = data == null ? "cancelled" : data.getStringExtra("code");
            call.reject(reason, reason);
            return;
        }
        String account = data.getStringExtra(DriveAuthorizationActivity.EMAIL);
        locked(call, (vault, config) -> {
            if (account == null || (config.has("account") && !account.equals(config.getString("account"))))
                throw new DriveApi.Failure("authorization", false);
            cancelled.set(false);
            DriveBackupWorker.api(getContext(), account, cancelled::get, ignored -> {}).list();
            config.put("account", account).put("needsAuth", false).put("status", "connected");
            vault.save(config);
            DriveBackupWorker.schedule(getContext(), config);
            call.resolve();
        });
    }

    @PluginMethod public void configure(PluginCall call) {
        locked(call, (vault, config) -> {
            Integer days = call.getInt("days");
            if (days == null || (days != 0 && days != 1 && days != 7) || !config.has("key") ||
                config.optBoolean("paused")) throw new DriveApi.Failure("recovery_required", false);
            config.put("schedule", days).put("metered", Boolean.TRUE.equals(call.getBoolean("metered")));
            vault.save(config);
            DriveBackupWorker.schedule(getContext(), config);
            call.resolve();
        });
    }

    @PluginMethod public void disconnect(PluginCall call) {
        cancelled.set(true);
        WorkManager work = WorkManager.getInstance(getContext());
        work.cancelUniqueWork(DriveBackupWorker.AUTO);
        work.cancelUniqueWork(DriveBackupWorker.MANUAL);
        locked(call, (vault, config) -> {
            closeCapture();
            closeRestore();
            JSONObject disconnected = new JSONObject().put("source", config.getString("source"));
            vault.save(disconnected);
            vault.sweep(disconnected);
            vault.file("safety.bundle").delete();
            vault.file("restore").delete();
            vault.file("capture").delete();
            cancelled.set(false);
            call.resolve();
        });
    }

    @PluginMethod public void list(PluginCall call) {
        locked(call, (vault, config) -> {
            cancelled.set(false);
            JSONArray entries = new JSONArray();
            for (JSONObject entry : DriveApi.history(api(config).list()))
                entries.put(new JSONObject().put("id", entry.getString("id")).put("time", entry.optString("createdTime"))
                    .put("size", entry.optLong("size")));
            call.resolve(new JSObject().put("entries", entries));
        });
    }

    @PluginMethod public void deleteBackups(PluginCall call) {
        locked(call, (vault, config) -> {
            cancelled.set(false);
            DriveApi api = api(config);
            config.put("schedule", 0).put("cleanup", false).put("status", "connected");
            config.remove("pending"); config.remove("ready"); config.remove("lastHash"); config.remove("lastVerified");
            vault.save(config);
            DriveBackupWorker.schedule(getContext(), config);
            WorkManager.getInstance(getContext()).cancelUniqueWork(DriveBackupWorker.MANUAL);
            for (JSONObject entry : api.list()) api.delete(entry);
            vault.sweep(config);
            call.resolve();
        });
    }

    @PluginMethod public void setupKey(PluginCall call) {
        locked(call, (vault, config) -> {
            if (config.has("key")) throw new DriveApi.Failure("recovery_required", false);
            cancelled.set(false);
            if (!api(config).list().isEmpty()) throw new DriveApi.Failure("recovery_required", false);
            byte[] key = new byte[32];
            new SecureRandom().nextBytes(key);
            String code = DriveVault.encode(key);
            java.util.Arrays.fill(key, (byte) 0);
            boolean fa = Boolean.TRUE.equals(call.getBoolean("fa"));
            getActivity().runOnUiThread(() -> {
                EditText text = new EditText(getActivity());
                text.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
                text.setSingleLine(true);
                text.setText(code);
                text.setKeyListener(null);
                text.setTextIsSelectable(true);
                AlertDialog dialog = new AlertDialog.Builder(getActivity())
                    .setTitle(fa ? "کلید بازیابی را ذخیره کنید" : "Save your recovery key")
                    .setMessage(fa ? "بدون این کلید، بازیابی در دستگاه دیگر ممکن نیست." :
                        "Keep this in a password manager or another safe place. You need it to restore on a clean device.")
                    .setView(text)
                    .setPositiveButton(fa ? "کلید را ذخیره کردم" : "I saved the key", (view, button) ->
                        locked(call, (nextVault, next) -> {
                            if (!config.getString("account").equals(next.optString("account")) || next.has("key") ||
                                !api(next).list().isEmpty()) throw new DriveApi.Failure("recovery_required", false);
                            next.put("key", code);
                            nextVault.save(next);
                            call.resolve();
                        }))
                    .setNegativeButton(android.R.string.cancel, (view, button) -> call.reject("cancelled", "cancelled"))
                    .setOnCancelListener(view -> call.reject("cancelled", "cancelled")).create();
                dialog.show();
                if (dialog.getWindow() != null) dialog.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
            });
        });
    }

    @PluginMethod public void beginCapture(PluginCall call) {
        locked(call, (vault, config) -> {
            boolean safety = Boolean.TRUE.equals(call.getBoolean("safety"));
            if (!safety && (!config.has("key") || config.optBoolean("paused"))) {
                call.resolve(new JSObject().put("skipped", true)); return;
            }
            if (safety && restore == null) throw new DriveApi.Failure("invalid_backup", false);
            closeCapture();
            JSONObject manifest = new JSONObject(call.getString("manifest", "{}"));
            if (!safety && manifest.optInt("count") == 0) {
                config.remove("ready");
                config.put("status", "empty");
                vault.save(config);
                vault.sweep(config);
                call.resolve(new JSObject().put("skipped", true).put("empty", true));
                return;
            }
            String generation = UUID.randomUUID().toString();
            manifest.put("version", 1).put("source", config.getString("source"))
                .put("createdAt", System.currentTimeMillis()).put("generation", generation);
            long needed = manifest.toString().getBytes(StandardCharsets.UTF_8).length + 1024 * 1024;
            for (int size : DriveBundle.lengths(manifest)) needed += size;
            vault.space(needed);
            byte[] key = safety ? restore.key : DriveVault.decode(config.getString("key"));
            try { capture = new Capture(vault.file("capture"), key, manifest, safety); }
            finally { if (!safety) java.util.Arrays.fill(key, (byte) 0); }
            call.resolve(new JSObject().put("id", generation));
        });
    }

    @PluginMethod public void appendCapture(PluginCall call) {
        locked(call, (vault, config) -> {
            checkCapture(call);
            String encoded = call.getString("data", "");
            if (encoded.length() > 1_400_000) throw new DriveApi.Failure("too_large", false);
            capture.append(Base64.decode(encoded, Base64.DEFAULT));
            call.resolve();
        });
    }

    @PluginMethod public void finishCapture(PluginCall call) {
        locked(call, (vault, config) -> {
            checkCapture(call);
            Capture stage = capture;
            capture = null;
            try {
                stage.finish();
                String hash = DriveBundle.hex(stage.hash.digest());
                File target = vault.file(stage.safety ? "safety.bundle" : stage.generation + ".bundle");
                if (stage.safety) {
                    android.system.Os.rename(stage.target.getPath(), target.getPath());
                } else {
                    if (!stage.target.renameTo(target)) throw new IOException("storage");
                    config.put("readyHash", hash).put("ready", stage.generation);
                    vault.save(config);
                    vault.sweep(config);
                    if (Boolean.TRUE.equals(call.getBoolean("manual"))) DriveBackupWorker.manual(getContext());
                }
                call.resolve();
            } finally { stage.close(); }
        });
    }

    private void checkCapture(PluginCall call) throws DriveApi.Failure {
        if (capture == null || !capture.generation.equals(call.getString("id")))
            throw new DriveApi.Failure("invalid_backup", false);
    }

    private void closeCapture() { if (capture != null) capture.close(); capture = null; }
    private void closeRestore() { if (restore != null) restore.close(); restore = null; }

    @PluginMethod public void cancel(PluginCall call) {
        if (transferring) cancelled.set(true);
        WorkManager.getInstance(getContext()).cancelUniqueWork(DriveBackupWorker.MANUAL);
        call.resolve();
    }

    @PluginMethod public void stageRestore(PluginCall call) {
        locked(call, (vault, config) -> {
            if (!config.has("account")) throw new DriveApi.Failure("authorization", false);
            if (config.has("key") && !Boolean.TRUE.equals(call.getBoolean("enterKey"))) {
                download(call, vault, config, DriveVault.decode(config.getString("key")));
                return;
            }
            boolean fa = Boolean.TRUE.equals(call.getBoolean("fa"));
            getActivity().runOnUiThread(() -> {
                EditText text = new EditText(getActivity());
                text.setSingleLine(true);
                text.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
                AlertDialog dialog = new AlertDialog.Builder(getActivity()).setView(text)
                    .setTitle(fa ? "کلید بازیابی" : "Recovery key")
                    .setPositiveButton(android.R.string.ok, (view, button) -> {
                        String value = text.getText().toString().trim();
                        text.setText("");
                        locked(call, (nextVault, next) -> {
                            if (!config.getString("account").equals(next.optString("account")))
                                throw new DriveApi.Failure("authorization", false);
                            download(call, nextVault, next, DriveVault.decode(value));
                        });
                    }).setNegativeButton(android.R.string.cancel, (view, button) -> call.reject("cancelled", "cancelled"))
                    .setOnCancelListener(view -> call.reject("cancelled", "cancelled")).create();
                dialog.show();
                if (dialog.getWindow() != null) dialog.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
            });
        });
    }

    private void download(PluginCall call, DriveVault vault, JSONObject config, byte[] key) throws Exception {
        closeRestore();
        closeCapture();
        cancelled.set(false);
        transferring = true;
        File target = vault.file("restore");
        try {
            if ("local-safety".equals(call.getString("id"))) {
                File safety = vault.file("safety.bundle");
                if (!safety.isFile()) throw new DriveApi.Failure("invalid_backup", false);
                vault.space(safety.length());
                try (InputStream in = new FileInputStream(safety); FileOutputStream out = new FileOutputStream(target)) {
                    byte[] bytes = new byte[64 * 1024];
                    int count;
                    while ((count = in.read(bytes)) != -1) {
                        if (cancelled.get()) throw new DriveApi.Failure("cancelled", false);
                        out.write(bytes, 0, count);
                    }
                }
                stageVerified(call, target, key, null, null);
                return;
            }
            DriveApi api = api(config);
            JSONObject entry = api.get(call.getString("id", ""));
            if (entry == null || !DriveApi.verified(entry)) throw new DriveApi.Failure("invalid_backup", false);
            long size = entry.getLong("size");
            vault.space(size);
            api.download(entry, target, size);
            JSONObject props = DriveApi.properties(entry);
            if (!DriveBundle.sha256(target).equals(props.getString("verified")))
                throw new DriveApi.Failure("invalid_backup", false);
            stageVerified(call, target, key, props.getString("source"), props.getString("generation"));
        } finally {
            transferring = false;
            if (restore == null) { target.delete(); java.util.Arrays.fill(key, (byte) 0); }
        }
    }

    private void stageVerified(PluginCall call, File target, byte[] key, String source, String generation) throws Exception {
        JSONObject manifest;
        try { manifest = DriveBundle.verify(target, key, source, generation); }
        catch (Exception error) { throw new DriveApi.Failure("wrong_key_or_invalid", false); }
        if (cancelled.get()) throw new DriveApi.Failure("cancelled", false);
        restore = new Restore(target, key, manifest);
        call.resolve(new JSObject().put("manifest", manifest));
    }

    @PluginMethod public void readAttachment(PluginCall call) {
        locked(call, (vault, config) -> {
            if (restore == null || restore.index >= restore.lengths.length)
                throw new DriveApi.Failure("invalid_backup", false);
            byte[] attachment = DriveBundle.bytes(restore.stream, restore.lengths[restore.index++], DriveBundle.MAX_ENTRY);
            call.resolve(new JSObject().put("data", Base64.encodeToString(attachment, Base64.NO_WRAP)));
        });
    }

    @PluginMethod public void prepareReplace(PluginCall call) {
        locked(call, (vault, config) -> {
            if (restore == null || restore.index != restore.lengths.length ||
                restore.stream.read() != -1 || !vault.file("safety.bundle").isFile())
                throw new DriveApi.Failure("invalid_backup", false);
            config.put("paused", true).put("status", "restore_pending");
            vault.save(config);
            DriveBackupWorker.schedule(getContext(), config);
            WorkManager.getInstance(getContext()).cancelUniqueWork(DriveBackupWorker.MANUAL);
            call.resolve();
        });
    }

    @PluginMethod public void finishRestore(PluginCall call) {
        locked(call, (vault, config) -> {
            if (Boolean.TRUE.equals(call.getBoolean("committed"))) {
                if (restore == null) throw new DriveApi.Failure("invalid_backup", false);
                if (!config.has("key")) config.put("key", DriveVault.encode(restore.key));
                config.remove("ready"); config.remove("pending"); config.remove("lastHash");
                config.put("schedule", 0).put("status", "restored");
            }
            config.put("paused", false);
            vault.save(config);
            vault.sweep(config);
            DriveBackupWorker.schedule(getContext(), config);
            closeRestore();
            closeCapture();
            call.resolve();
        });
    }

    @PluginMethod public void clearInterruptedRestore(PluginCall call) {
        locked(call, (vault, config) -> {
            if (config.optBoolean("paused") && restore == null) {
                config.remove("ready"); config.remove("pending"); config.remove("lastHash");
                config.put("paused", false).put("schedule", 0).put("status", "connected");
                vault.save(config);
                vault.sweep(config);
            }
            call.resolve();
        });
    }

    @Override protected void handleOnDestroy() {
        cancelled.set(true);
        io.submit(() -> { closeCapture(); closeRestore(); });
        io.shutdown();
    }
}
