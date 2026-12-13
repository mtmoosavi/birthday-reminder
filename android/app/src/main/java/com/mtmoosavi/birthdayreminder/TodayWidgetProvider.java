package com.mtmoosavi.birthdayreminder;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.util.List;
import org.json.JSONObject;

public class TodayWidgetProvider extends AppWidgetProvider {
    static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, TodayWidgetProvider.class));
        new TodayWidgetProvider().onUpdate(context, manager, ids);
    }

    @Override public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (Intent.ACTION_DATE_CHANGED.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) updateAll(context);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        onUpdate(context, manager, new int[] { id });
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        SharedPreferences preferences = TodayWidgetPlugin.preferences(context);
        String raw = preferences.getString("data", "");
        JSONObject data;
        try { data = new JSONObject(raw); } catch (Exception ignored) { data = new JSONObject(); }
        if (!BuildConfig.FLAVOR.equals(preferences.getString("snapshot_store", ""))) data.remove("extras");
        boolean english = "en".equals(data.optString("language"));
        long now = System.currentTimeMillis();
        boolean hasPurchase = TodayWidgetPlugin.hasFullVersion(context);
        float fontScale = context.getResources().getConfiguration().fontScale;
        for (int id : ids) {
            int height = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110);
            int width = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 180);
            int columns = TodayWidgetContent.columnCount(width, height);
            int rowsPerColumn = TodayWidgetContent.rowsPerColumn(height, fontScale);
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.today_widget);
            views.setInt(R.id.widget_root, "setLayoutDirection", english ? View.LAYOUT_DIRECTION_LTR : View.LAYOUT_DIRECTION_RTL);
            views.setTextViewText(R.id.widget_title, english ? "Today ✨" : "امروز ✨");
            views.removeAllViews(R.id.widget_body);
            views.removeAllViews(R.id.widget_body_secondary);
            views.setViewVisibility(R.id.widget_body_secondary, columns == 2 ? View.VISIBLE : View.GONE);
            List<String> lines = TodayWidgetContent.rows(data, hasPurchase, now, rowsPerColumn * columns, width / columns < 240);
            for (int index = 0; index < lines.size(); index++) {
                RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.today_widget_row);
                row.setTextViewText(R.id.widget_row, lines.get(index));
                views.addView(index < rowsPerColumn ? R.id.widget_body : R.id.widget_body_secondary, row);
            }
            Intent openToday = new Intent(Intent.ACTION_VIEW, Uri.parse("birthday-reminder://today"), context, MainActivity.class);
            views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, openToday, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            manager.updateAppWidget(id, views);
        }
    }
}
