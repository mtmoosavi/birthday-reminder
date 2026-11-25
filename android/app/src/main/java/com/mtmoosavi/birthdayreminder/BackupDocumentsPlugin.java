package com.mtmoosavi.birthdayreminder;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "BackupDocuments")
public class BackupDocumentsPlugin extends Plugin {
    private static final int MAX_BYTES = 16 * 1024 * 1024;

    @PluginMethod
    public void save(PluginCall call) {
        String content = call.getString("content");
        if (content == null || content.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) { call.reject("invalid_backup"); return; }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name", "birthday-reminder-backup.json"));
        try { startActivityForResult(call, intent, "documentCreated"); }
        catch (Exception exception) { call.reject("picker_unavailable", exception); }
    }

    @ActivityCallback
    private void documentCreated(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) { call.reject("cancelled"); return; }
        new Thread(() -> {
            try {
                try (OutputStream stream = getContext().getContentResolver().openOutputStream(result.getData().getData(), "wt")) {
                    if (stream == null) throw new IllegalStateException("Document unavailable");
                    stream.write(call.getString("content", "").getBytes(StandardCharsets.UTF_8));
                    stream.flush();
                }
                call.resolve();
            } catch (Exception exception) { call.reject("write_failed", exception); }
        }).start();
    }

    @PluginMethod
    public void open(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        try { startActivityForResult(call, intent, "documentOpened"); }
        catch (Exception exception) { call.reject("picker_unavailable", exception); }
    }

    @ActivityCallback
    private void documentOpened(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) { call.reject("cancelled"); return; }
        new Thread(() -> {
            try (InputStream stream = getContext().getContentResolver().openInputStream(result.getData().getData()); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                if (stream == null) throw new IllegalStateException("Document unavailable");
                byte[] buffer = new byte[8192];
                int count;
                while ((count = stream.read(buffer)) != -1) {
                    if (bytes.size() + count > MAX_BYTES) throw new IllegalArgumentException("Backup too large");
                    bytes.write(buffer, 0, count);
                }
                JSObject response = new JSObject();
                response.put("content", bytes.toString(StandardCharsets.UTF_8.name()));
                call.resolve(response);
            } catch (Exception exception) { call.reject("read_failed", exception); }
        }).start();
    }
}
