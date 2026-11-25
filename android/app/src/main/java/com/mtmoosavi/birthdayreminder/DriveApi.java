package com.mtmoosavi.birthdayreminder;

import android.net.Uri;
import android.util.Log;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

class DriveApi {
    private static final String API = "https://www.googleapis.com/drive/v3/";
    private static final String UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
    private static final String FIELDS = "id,size,sha256Checksum,appProperties,createdTime,parents";
    private static final int CHUNK = 8 * 1024 * 1024;
    static final String FORMAT = "birthday-reminder-v1";
    final String token;
    interface Cancelled { boolean get(); }
    interface Progress { void accept(long bytes); }
    final Cancelled cancelled;
    final Progress progress;

    static final class Failure extends IOException {
        final String code;
        final boolean retry;
        Failure(String code, boolean retry) { super(code); this.code = code; this.retry = retry; }
    }

    DriveApi(String token, Cancelled cancelled, Progress progress) {
        this.token = token;
        this.cancelled = cancelled;
        this.progress = progress;
    }

    void check() throws Failure {
        if (cancelled.get() || Thread.currentThread().isInterrupted()) throw new Failure("cancelled", false);
    }

    private HttpURLConnection open(String method, String address) throws Exception {
        check();
        URL url = new URL(address);
        if (!"https".equals(url.getProtocol()) || !"www.googleapis.com".equals(url.getHost()) ||
            url.getUserInfo() != null || url.getPort() != -1) throw new Failure("verification", false);
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(20_000);
        connection.setReadTimeout(30_000);
        connection.setRequestMethod(method);
        connection.setRequestProperty("Authorization", "Bearer " + token);
        connection.setRequestProperty("Accept-Encoding", "identity");
        return connection;
    }

    private static int status(HttpURLConnection connection, String operation, long bytes) throws IOException {
        int status;
        try { status = connection.getResponseCode(); }
        catch (IOException error) {
            Log.i("DriveBackup", operation + " status=network bytesSent=" + bytes);
            throw error;
        }
        Log.i("DriveBackup", operation + " status=" + status + " bytesSent=" + bytes);
        return status;
    }

    private static String read(InputStream input) throws IOException {
        if (input == null) return "";
        try (InputStream in = input; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = in.read(buffer)) != -1) {
                if (out.size() + count > 2 * 1024 * 1024) throw new IOException("response_limit");
                out.write(buffer, 0, count);
            }
            Log.i("DriveBackup", "metadata bytesReceived=" + out.size());
            return out.toString("UTF-8");
        }
    }

    static boolean retryable(int status, String reason) {
        return status == 429 || (status >= 500 && status <= 599) ||
            (status == 403 && ("rateLimitExceeded".equals(reason) || "userRateLimitExceeded".equals(reason)));
    }

    private static Failure failure(HttpURLConnection connection, int status) {
        String reason = "";
        if (status == 403) {
            try {
                reason = new JSONObject(read(connection.getErrorStream())).getJSONObject("error")
                    .getJSONArray("errors").getJSONObject(0).getString("reason");
            } catch (Exception ignored) {}
        }
        if (retryable(status, reason)) return new Failure("retry", true);
        if (status == 401 || "insufficientPermissions".equals(reason) || "authError".equals(reason))
            return new Failure("authorization", false);
        if ("storageQuotaExceeded".equals(reason)) return new Failure("quota", false);
        return new Failure(status == 403 ? "drive_access" : "drive_error", false);
    }

    private JSONObject json(String method, String operation, String address, JSONObject body, boolean allowMissing) throws Exception {
        HttpURLConnection connection = open("PATCH".equals(method) ? "POST" : method, address);
        try {
            if ("PATCH".equals(method)) connection.setRequestProperty("X-HTTP-Method-Override", "PATCH");
            byte[] bytes = body == null ? new byte[0] : body.toString().getBytes(StandardCharsets.UTF_8);
            if (body != null) send(connection, bytes, bytes.length, "application/json; charset=UTF-8");
            int status = status(connection, operation, bytes.length);
            if (allowMissing && status == 404) return null;
            if (status < 200 || status >= 300) throw failure(connection, status);
            return status == 204 ? new JSONObject() : new JSONObject(read(connection.getInputStream()));
        } finally { connection.disconnect(); }
    }

    private static void send(HttpURLConnection connection, byte[] bytes, int length, String type) throws IOException {
        connection.setDoOutput(true);
        if (type != null) connection.setRequestProperty("Content-Type", type);
        connection.setFixedLengthStreamingMode(length);
        try (OutputStream out = connection.getOutputStream()) { out.write(bytes, 0, length); }
    }

    private String file(String id) throws Failure {
        if (!id.matches("[A-Za-z0-9_-]{1,200}")) throw new Failure("verification", false);
        return API + "files/" + id;
    }

    JSONObject get(String id) throws Exception {
        return json("GET", "files.get", file(id) + "?fields=" + Uri.encode(FIELDS), null, true);
    }

    String reserve() throws Exception {
        return json("GET", "files.generateIds", API + "files/generateIds?count=1&space=appDataFolder",
            null, false).getJSONArray("ids").getString(0);
    }

    List<JSONObject> list() throws Exception {
        List<JSONObject> result = new ArrayList<>();
        String page = "";
        for (int index = 0; index < 100; index++) {
            String query = "trashed=false and appProperties has { key='format' and value='" + FORMAT + "' }";
            JSONObject response = json("GET", "files.list", API + "files?spaces=appDataFolder&pageSize=100&q="
                + Uri.encode(query) + "&fields=" + Uri.encode("nextPageToken,incompleteSearch,files(" + FIELDS + ")")
                + (page.isEmpty() ? "" : "&pageToken=" + Uri.encode(page)), null, false);
            if (response.optBoolean("incompleteSearch")) throw new Failure("retry", true);
            JSONArray files = response.getJSONArray("files");
            for (int position = 0; position < files.length(); position++) {
                JSONObject entry = files.getJSONObject(position);
                if (owned(entry)) result.add(entry);
            }
            page = response.optString("nextPageToken");
            if (page.isEmpty()) return result;
        }
        throw new Failure("drive_error", false);
    }

    static JSONObject properties(JSONObject entry) {
        JSONObject props = entry.optJSONObject("appProperties");
        return props == null ? new JSONObject() : props;
    }

    static boolean owned(JSONObject entry) {
        JSONObject props = properties(entry);
        return FORMAT.equals(props.optString("format")) && props.optString("source").matches("[a-f0-9-]{36}") &&
            props.optString("generation").matches("[a-f0-9-]{36}") &&
            entry.optString("id").matches("[A-Za-z0-9_-]{1,200}");
    }

    static boolean verified(JSONObject entry) {
        String checksum = properties(entry).optString("verified");
        return owned(entry) && checksum.matches("[a-f0-9]{64}") &&
            checksum.equals(entry.optString("sha256Checksum", checksum)) &&
            entry.optLong("size") > 0 && entry.optLong("size") <= DriveBundle.MAX;
    }

    static List<JSONObject> history(List<JSONObject> inventory) {
        List<JSONObject> result = new ArrayList<>();
        for (JSONObject entry : inventory) if (verified(entry)) result.add(entry);
        Collections.sort(result, (left, right) -> {
            int order = right.optString("createdTime").compareTo(left.optString("createdTime"));
            return order != 0 ? order : right.optString("id").compareTo(left.optString("id"));
        });
        return result;
    }

    static List<JSONObject> expired(List<JSONObject> inventory, String source, String keyTag) {
        List<JSONObject> expired = new ArrayList<>();
        int kept = 0;
        for (JSONObject entry : history(inventory)) {
            JSONObject props = properties(entry);
            if (source.equals(props.optString("source")) && keyTag.equals(props.optString("keyTag")) && kept++ >= 2)
                expired.add(entry);
        }
        return expired;
    }

    void delete(JSONObject entry) throws Exception {
        if (!owned(entry)) throw new Failure("verification", false);
        json("DELETE", "files.delete", file(entry.getString("id")), null, true);
    }

    void publish(String id, JSONObject props, String checksum) throws Exception {
        JSONObject response = json("PATCH", "files.update", file(id) + "?fields=" + Uri.encode(FIELDS),
            new JSONObject().put("appProperties", new JSONObject(props.toString()).put("verified", checksum)), false);
        if (!id.equals(response.optString("id")) || !verified(response) ||
            !checksum.equals(properties(response).optString("verified"))) throw new Failure("verification", false);
    }

    String initiate(JSONObject metadata, long length) throws Exception {
        byte[] bytes = metadata.toString().getBytes(StandardCharsets.UTF_8);
        HttpURLConnection connection = open("POST", UPLOAD + "?uploadType=resumable&fields=id");
        try {
            connection.setRequestProperty("X-Upload-Content-Length", Long.toString(length));
            connection.setRequestProperty("X-Upload-Content-Type", "application/octet-stream");
            send(connection, bytes, bytes.length, "application/json; charset=UTF-8");
            int status = status(connection, "files.create.resumable", bytes.length);
            if (status == 409) throw new Failure("retry", true);
            if (status != 200 && status != 201) throw failure(connection, status);
            String location = connection.getHeaderField("Location");
            if (location == null || location.length() > 4096) throw new Failure("verification", false);
            return location;
        } finally { connection.disconnect(); }
    }

    static long acknowledged(String range, long total) throws Failure {
        if (range == null) return 0;
        if (!range.matches("bytes=0-[0-9]{1,12}")) throw new Failure("verification", false);
        long offset = Long.parseLong(range.substring(8)) + 1;
        if (offset >= total) throw new Failure("verification", false);
        return offset;
    }

    private long put(String session, long total, long offset, byte[] bytes, int length) throws Exception {
        HttpURLConnection connection = open("PUT", session);
        try {
            connection.setRequestProperty("Content-Range", length == 0 ? "bytes */" + total :
                "bytes " + offset + "-" + (offset + length - 1) + "/" + total);
            send(connection, bytes, length, "application/octet-stream");
            int status = status(connection, length == 0 ? "upload.probe" : "upload.chunk", length);
            if (status == 200 || status == 201) return total;
            if (status == 404 || status == 410) return -1;
            if (status == 308) return acknowledged(connection.getHeaderField("Range"), total);
            throw failure(connection, status);
        } finally { connection.disconnect(); }
    }

    boolean upload(String session, File payload, boolean resume) throws Exception {
        try (RandomAccessFile file = new RandomAccessFile(payload, "r")) {
            long total = file.length();
            byte[] chunk = new byte[(int) Math.min(CHUNK, total)];
            long offset = resume ? put(session, total, 0, chunk, 0) : 0;
            while (offset >= 0 && offset < total) {
                check();
                file.seek(offset);
                int length = (int) Math.min(chunk.length, total - offset);
                file.readFully(chunk, 0, length);
                long next = put(session, total, offset, chunk, length);
                if (next < 0) return false;
                if (next <= offset || next > offset + length) throw new Failure("retry", true);
                offset = next;
                progress.accept(offset);
            }
            return offset == total;
        }
    }

    void download(JSONObject entry, File target, long size) throws Exception {
        HttpURLConnection connection = open("GET", file(entry.getString("id")) + "?alt=media");
        long received = 0;
        try {
            int status = status(connection, "files.get.media", 0);
            if (status != 200) throw failure(connection, status);
            try (InputStream in = connection.getInputStream(); FileOutputStream out = new FileOutputStream(target)) {
                byte[] buffer = new byte[64 * 1024];
                int count;
                long last = 0;
                while ((count = in.read(buffer)) != -1) {
                    check();
                    received += count;
                    if (received > size) throw new Failure("verification", false);
                    out.write(buffer, 0, count);
                    if (received - last >= 1024 * 1024) { progress.accept(received); last = received; }
                }
                if (received != size) throw new Failure("verification", false);
                out.getFD().sync();
                progress.accept(received);
            }
        } finally {
            Log.i("DriveBackup", "files.get.media bytesReceived=" + received);
            connection.disconnect();
        }
    }
}
