package com.mtmoosavi.birthdayreminder;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;

final class DriveUpload {
    interface Persist { void save() throws Exception; }
    interface Readback { File prepare() throws Exception; }

    static void verifyAndPublish(DriveApi api, String source, String keyTag, JSONObject pending, File bundle,
                                 Persist persist, Readback readbackFile) throws Exception {
        String id = pending.getString("id");
        String generation = pending.getString("generation");
        String checksum = DriveBundle.sha256(bundle);
        JSONObject remote = api.get(id);
        if (remote == null) {
            String session = pending.optString("session");
            boolean resume = !session.isEmpty();
            if (!resume) {
                JSONObject props = new JSONObject().put("format", DriveApi.FORMAT)
                    .put("source", source).put("generation", generation).put("keyTag", keyTag);
                session = api.initiate(new JSONObject().put("id", id).put("name", "Birthday Reminder snapshot")
                    .put("parents", new JSONArray().put("appDataFolder")).put("appProperties", props), bundle.length());
                pending.put("session", session);
                persist.save();
            }
            if (!api.upload(session, bundle, resume)) {
                pending.remove("session");
                persist.save();
                throw new DriveApi.Failure("retry", true);
            }
            remote = api.get(id);
        }
        if (remote == null) throw new DriveApi.Failure("retry", true);
        JSONObject props = DriveApi.properties(remote);
        if (!DriveApi.owned(remote) || !id.equals(remote.optString("id")) ||
            !source.equals(props.optString("source")) || !generation.equals(props.optString("generation")) ||
            !keyTag.equals(props.optString("keyTag")) || remote.optLong("size") != bundle.length())
            throw new DriveApi.Failure("verification", false);
        String remoteChecksum = remote.optString("sha256Checksum");
        if (remoteChecksum.isEmpty() && !DriveApi.verified(remote)) {
            File readback = readbackFile.prepare();
            try {
                api.download(remote, readback, bundle.length());
                remoteChecksum = DriveBundle.sha256(readback);
            } finally { readback.delete(); }
        } else if (remoteChecksum.isEmpty()) remoteChecksum = props.optString("verified");
        if (!checksum.equals(remoteChecksum)) throw new DriveApi.Failure("verification", false);
        if (!DriveApi.verified(remote)) api.publish(id, props, checksum);
    }
}
