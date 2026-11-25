package com.mtmoosavi.birthdayreminder;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PeopleContacts")
public class PeopleContactsPlugin extends Plugin {
    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
        startActivityForResult(call, intent, "contactPicked");
    }

    @ActivityCallback
    private void contactPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Contact selection cancelled");
            return;
        }
        try (Cursor cursor = getContext().getContentResolver().query(result.getData().getData(), new String[] {
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER
        }, null, null, null)) {
            if (cursor == null || !cursor.moveToFirst()) {
                call.reject("Contact unavailable");
                return;
            }
            JSObject contact = new JSObject();
            contact.put("name", cursor.getString(0));
            contact.put("phone", cursor.getString(1));
            call.resolve(contact);
        } catch (Exception exception) {
            call.reject("Could not read selected contact", exception);
        }
    }

    @PluginMethod
    public void dial(PluginCall call) {
        String phone = call.getString("phone");
        if (phone == null || phone.trim().isEmpty()) { call.reject("Phone number required"); return; }
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(phone))));
            call.resolve();
        } catch (Exception exception) {
            call.reject("Could not open dialer", exception);
        }
    }
}
