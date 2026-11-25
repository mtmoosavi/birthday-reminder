package com.mtmoosavi.birthdayreminder;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import android.util.Base64;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.UUID;
import java.util.concurrent.locks.ReentrantLock;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class DriveVault {
    static final ReentrantLock LOCK = new ReentrantLock();
    static final String KEY_ALIAS = "birthday-reminder-drive-v1";
    final File dir;
    final AtomicFile state;

    DriveVault(Context context) throws IOException {
        dir = new File(context.getNoBackupFilesDir(), "drive-v1");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("storage");
        state = new AtomicFile(new File(dir, "state"));
    }

    private SecretKey wrappingKey() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        SecretKey key = (SecretKey) store.getKey(KEY_ALIAS, null);
        if (key != null) return key;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return generator.generateKey();
    }

    JSONObject load() throws Exception {
        byte[] blob;
        try { blob = state.readFully(); }
        catch (FileNotFoundException absent) {
            if (state.getBaseFile().exists()) throw absent;
            return new JSONObject().put("source", UUID.randomUUID().toString());
        }
        if (blob.length < 28) throw new IOException("storage");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, wrappingKey(), new GCMParameterSpec(128, blob, 0, 12));
        return new JSONObject(new String(cipher.doFinal(blob, 12, blob.length - 12), StandardCharsets.UTF_8));
    }

    void save(JSONObject value) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, wrappingKey());
        byte[] encrypted = cipher.doFinal(value.toString().getBytes(StandardCharsets.UTF_8));
        FileOutputStream out = state.startWrite();
        try {
            out.write(cipher.getIV());
            out.write(encrypted);
            out.getFD().sync();
            state.finishWrite(out);
        } catch (Exception error) {
            state.failWrite(out);
            throw error;
        }
    }

    static String encode(byte[] value) {
        return Base64.encodeToString(value, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
    }

    static byte[] decode(String value) throws IOException {
        if (!value.matches("[A-Za-z0-9_-]{43}")) throw new IOException("invalid_key");
        byte[] key = Base64.decode(value, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
        if (!encode(key).equals(value)) throw new IOException("invalid_key");
        return key;
    }

    File file(String name) { return new File(dir, name); }

    void space(long bytes) throws IOException {
        if (dir.getUsableSpace() < bytes + 8L * 1024 * 1024) throw new IOException("storage");
    }

    void sweep(JSONObject config) {
        File[] files = dir.listFiles();
        if (files == null) return;
        String ready = config.optString("ready");
        JSONObject pending = config.optJSONObject("pending");
        String uploading = pending == null ? "" : pending.optString("generation");
        for (File file : files) {
            String name = file.getName();
            if (name.matches("[a-f0-9-]{36}\\.bundle") && !name.equals(ready + ".bundle") &&
                !name.equals(uploading + ".bundle")) file.delete();
        }
    }
}
