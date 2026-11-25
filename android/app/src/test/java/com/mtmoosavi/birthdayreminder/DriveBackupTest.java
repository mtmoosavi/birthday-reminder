package com.mtmoosavi.birthdayreminder;

import static org.junit.Assert.*;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;
import java.io.*;
import java.nio.file.Files;
import java.security.SecureRandom;
import java.util.*;

public class DriveBackupTest {
    private static final String SOURCE = "11111111-1111-4111-8111-111111111111";
    private static final String OTHER = "22222222-2222-4222-8222-222222222222";
    private static final String GEN = "33333333-3333-4333-8333-333333333333";
    private static final String SHA = "0123456789abcdef".repeat(4);
    @Rule public TemporaryFolder temp = new TemporaryFolder();

    @Test public void recoversWithSameKeyAndRejectsWrongKeyTamperingAndTruncation() throws Exception {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        byte[] recovered = Base64.getUrlDecoder().decode(Base64.getUrlEncoder().withoutPadding().encodeToString(key));
        int mediaLength = 700_000;
        byte[] media = new byte[mediaLength];
        new SecureRandom().nextBytes(media);
        File bundle = temp.newFile();
        JSONObject manifest = new JSONObject().put("version", 1).put("source", SOURCE)
            .put("generation", GEN).put("createdAt", 1).put("count", 1)
            .put("data", new JSONObject().put("private", "confidential"))
            .put("lengths", new JSONArray().put(mediaLength).put(mediaLength));
        try (DataOutputStream out = DriveBundle.write(new FileOutputStream(bundle), key)) {
            DriveBundle.header(out, manifest);
            out.write(media);
            out.write(media);
        }
        assertEquals("confidential", DriveBundle.verify(bundle, recovered, SOURCE, GEN)
            .getJSONObject("data").getString("private"));
        assertThrows(Exception.class, () -> DriveBundle.verify(bundle, new byte[32], SOURCE, GEN));
        assertThrows(Exception.class, () -> DriveBundle.verify(bundle, recovered, OTHER, GEN));
        byte[] original = Files.readAllBytes(bundle.toPath());
        byte[] altered = original.clone();
        altered[altered.length - 1024] ^= 1;
        Files.write(bundle.toPath(), altered);
        assertThrows(Exception.class, () -> DriveBundle.verify(bundle, recovered, SOURCE, GEN));
        Files.write(bundle.toPath(), Arrays.copyOf(original, original.length - 1));
        assertThrows(Exception.class, () -> DriveBundle.verify(bundle, recovered, SOURCE, GEN));
    }

    private static JSONObject snapshot(String id, String source, String time, String marker, String checksum, String key) throws Exception {
        return new JSONObject().put("id", id).put("size", 777).put("createdTime", time)
            .put("sha256Checksum", checksum).put("appProperties", new JSONObject().put("format", DriveApi.FORMAT)
                .put("source", source).put("generation", GEN).put("keyTag", key).put("verified", marker));
    }

    @Test public void keepsTwoVerifiedCopiesAndPreservesOtherLineagesAndKeys() throws Exception {
        List<JSONObject> entries = Arrays.asList(
            snapshot("old", SOURCE, "2026-01-01", SHA, SHA, "one"),
            snapshot("new", SOURCE, "2026-01-03", SHA, SHA, "one"),
            snapshot("middle", SOURCE, "2026-01-02", SHA, SHA, "one"),
            snapshot("damaged", SOURCE, "2026-01-04", SHA, "different", "one"),
            snapshot("unpublished", SOURCE, "2026-01-05", "", SHA, "one"),
            snapshot("other", OTHER, "2026-01-06", SHA, SHA, "one"),
            snapshot("old_key", SOURCE, "2026-01-07", SHA, SHA, "two"));
        assertEquals("old", DriveApi.expired(entries, SOURCE, "one").get(0).getString("id"));
        assertEquals(1, DriveApi.expired(entries, SOURCE, "one").size());
        assertTrue(DriveApi.expired(entries.subList(1, entries.size()), SOURCE, "one").isEmpty());
    }

    @Test public void resumableOffsetsAndRetryableErrorsAreBounded() throws Exception {
        assertEquals(0L, DriveApi.acknowledged(null, 300_000));
        assertEquals(262_144L, DriveApi.acknowledged("bytes=0-262143", 300_000));
        assertThrows(DriveApi.Failure.class, () -> DriveApi.acknowledged("bytes=0-300000", 300_000));
        assertThrows(DriveApi.Failure.class, () -> DriveApi.acknowledged("bytes=5-50", 300_000));
        assertTrue(DriveApi.retryable(429, ""));
        assertTrue(DriveApi.retryable(503, ""));
        assertTrue(DriveApi.retryable(403, "userRateLimitExceeded"));
        assertFalse(DriveApi.retryable(403, "storageQuotaExceeded"));
        assertFalse(DriveApi.retryable(401, ""));
    }

    @Test public void lostFinalResponseReusesTheReservedIdWithoutCreatingAnotherFile() throws Exception {
        File bundle = temp.newFile();
        Files.write(bundle.toPath(), new byte[]{1, 2, 3});
        String checksum = DriveBundle.sha256(bundle);
        class FakeDrive extends DriveApi {
            int initiations;
            int uploads;
            int promotions;
            JSONObject remote;
            FakeDrive() { super("", () -> false, ignored -> {}); }
            @Override JSONObject get(String id) { assertEquals("reserved", id); return remote; }
            @Override String initiate(JSONObject metadata, long size) throws Exception {
                assertEquals("reserved", metadata.getString("id"));
                initiations++;
                return "opaque-session";
            }
            @Override boolean upload(String session, File file, boolean resume) throws Exception {
                assertEquals("opaque-session", session);
                uploads++;
                remote = snapshot("reserved", SOURCE, "2026-01-01", "", checksum, "key")
                    .put("size", bundle.length());
                throw new IOException("response lost");
            }
            @Override void publish(String id, JSONObject props, String verified) throws Exception {
                assertEquals(checksum, verified);
                promotions++;
                properties(remote).put("verified", verified);
            }
        }
        FakeDrive fake = new FakeDrive();
        JSONObject pending = new JSONObject().put("id", "reserved").put("generation", GEN);
        String[] durable = { pending.toString() };
        assertThrows(IOException.class, () -> DriveUpload.verifyAndPublish(fake, SOURCE, "key", pending,
            bundle, () -> durable[0] = pending.toString(), () -> temp.newFile()));
        JSONObject restarted = new JSONObject(durable[0]);
        assertEquals("opaque-session", restarted.getString("session"));
        DriveUpload.verifyAndPublish(fake, SOURCE, "key", restarted, bundle, () -> fail("No new session"), () -> temp.newFile());
        DriveUpload.verifyAndPublish(fake, SOURCE, "key", restarted, bundle, () -> fail("No new session"), () -> temp.newFile());
        assertEquals(1, fake.initiations);
        assertEquals(1, fake.uploads);
        assertEquals(1, fake.promotions);
    }
}
