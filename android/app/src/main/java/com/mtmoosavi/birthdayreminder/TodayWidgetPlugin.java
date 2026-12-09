package com.mtmoosavi.birthdayreminder;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TodayWidget")
public class TodayWidgetPlugin extends Plugin {
    static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("today_widget", Context.MODE_PRIVATE);
    }

    private static String purchaseKey() { return "full_version_" + BuildConfig.FLAVOR; }

    static boolean hasFullVersion(Context context) {
        return preferences(context).getBoolean(purchaseKey(), false);
    }

    @PluginMethod
    public void getStoreAccess(PluginCall call) {
        JSObject result = new JSObject();
        result.put("fullVersion", hasFullVersion(getContext()));
        call.resolve(result);
    }

    static void cacheFullVersion(Context context, boolean fullVersion) {
        if (hasFullVersion(context) == fullVersion) return;
        preferences(context).edit().putBoolean(purchaseKey(), fullVersion).apply();
        TodayWidgetProvider.updateAll(context);
    }

    @PluginMethod
    public void sync(PluginCall call) {
        String data = call.getString("data");
        if (data == null) { call.reject("Missing widget data"); return; }
        preferences(getContext()).edit().putString("data", data).putString("snapshot_store", BuildConfig.FLAVOR).apply();
        TodayWidgetProvider.updateAll(getContext());
        call.resolve();
    }
}
