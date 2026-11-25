package com.mtmoosavi.birthdayreminder;

import com.google.crypto.tink.subtle.AesGcmHkdfStreaming;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

final class DriveBundle {
    static final long MAX = 512L * 1024 * 1024;
    static final int MAX_RECORD_BYTES = 8 * 1024 * 1024;
    static final int MAX_MEDIA = 8192;
    static final int MAX_ENTRY = 1024 * 1024;
    private static final byte[] DOMAIN = "birthday-reminder/drive/v1".getBytes(StandardCharsets.UTF_8);
    private static final int MAGIC = 0x42524431;

    static AesGcmHkdfStreaming cipher(byte[] key) throws Exception {
        if (key.length != 32) throw new IOException("invalid_key");
        return new AesGcmHkdfStreaming(key, "HmacSha256", 32, 1024 * 1024, 0);
    }

    static DataOutputStream write(OutputStream file, byte[] key) throws Exception {
        return new DataOutputStream(new BufferedOutputStream(cipher(key).newEncryptingStream(file, DOMAIN)));
    }

    static DataInputStream read(InputStream file, byte[] key) throws Exception {
        return new DataInputStream(new BufferedInputStream(cipher(key).newDecryptingStream(file, DOMAIN)));
    }

    static void header(DataOutputStream out, JSONObject manifest) throws Exception {
        byte[] json = manifest.toString().getBytes(StandardCharsets.UTF_8);
        if (json.length > MAX_RECORD_BYTES) throw new IOException("too_large");
        out.writeInt(MAGIC);
        out.writeInt(json.length);
        out.write(json);
    }

    static JSONObject header(DataInputStream in) throws Exception {
        if (in.readInt() != MAGIC) throw new IOException("invalid_backup");
        return new JSONObject(new String(bytes(in, in.readInt(), MAX_RECORD_BYTES), StandardCharsets.UTF_8));
    }

    static int[] lengths(JSONObject manifest) throws Exception {
        if (manifest.getInt("version") != 1 || manifest.getLong("createdAt") <= 0 ||
            !manifest.getString("source").matches("[a-f0-9-]{36}") ||
            !manifest.getString("generation").matches("[a-f0-9-]{36}")) throw new IOException("invalid_backup");
        manifest.getJSONObject("data");
        int count = manifest.getInt("count");
        if (count < 0 || count > 100_000) throw new IOException("invalid_backup");
        JSONArray lengths = manifest.getJSONArray("lengths");
        if (lengths.length() > MAX_MEDIA) throw new IOException("too_large");
        int[] result = new int[lengths.length()];
        long total = MAX_RECORD_BYTES + 1024 * 1024;
        for (int index = 0; index < result.length; index++) {
            long length = lengths.getLong(index);
            if (length <= 0 || length > MAX_ENTRY || (total += length) > MAX)
                throw new IOException("too_large");
            result[index] = (int) length;
        }
        return result;
    }

    static byte[] bytes(DataInputStream in, int size, int limit) throws IOException {
        if (size < 0 || size > limit) throw new IOException("invalid_backup");
        byte[] value = new byte[size];
        in.readFully(value);
        return value;
    }

    static JSONObject verify(File file, byte[] key, String source, String generation) throws Exception {
        if (file.length() == 0 || file.length() > MAX) throw new IOException("invalid_backup");
        try (DataInputStream in = read(new FileInputStream(file), key)) {
            JSONObject manifest = header(in);
            if ((source != null && !source.equals(manifest.getString("source"))) ||
                (generation != null && !generation.equals(manifest.getString("generation"))))
                throw new IOException("invalid_backup");
            for (int length : lengths(manifest)) bytes(in, length, MAX_ENTRY);
            if (in.read() != -1) throw new IOException("invalid_backup");
            return manifest;
        }
    }

    static String hex(byte[] bytes) {
        final char[] alphabet = "0123456789abcdef".toCharArray();
        char[] output = new char[2 * bytes.length];
        for (int index = 0; index < bytes.length; index++) {
            output[index * 2] = alphabet[(bytes[index] & 255) >>> 4];
            output[index * 2 + 1] = alphabet[bytes[index] & 15];
        }
        return new String(output);
    }

    static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            int count;
            while ((count = in.read(buffer)) != -1) digest.update(buffer, 0, count);
        }
        return hex(digest.digest());
    }
}
