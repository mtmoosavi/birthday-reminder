package com.mtmoosavi.birthdayreminder;

import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

final class TodayWidgetContent {
    static int columnCount(int width, int height) {
        return width >= 360 && height >= 145 ? 2 : 1;
    }

    static int rowsPerColumn(int height, float fontScale) {
        float scale = Math.max(1f, fontScale);
        return Math.max(1, Math.min(7, (int) ((height - 37 - 22 * scale) / (18 * scale))));
    }

    static String day(long time) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(time));
    }

    static List<String> rows(JSONObject data, boolean hasPurchase, long now, int capacity) {
        return rows(data, hasPurchase, now, capacity, false);
    }

    static List<String> rows(JSONObject data, boolean hasPurchase, long now, int capacity, boolean compact) {
        boolean english = "en".equals(data.optString("language"));
        String date = day(now);
        JSONObject dates = data.optJSONObject("dates");
        List<String> rows = new ArrayList<>();
        if (dates == null || !dates.has(date)) {
            rows.add(english ? "Open the app to update Today" : "برای به‌روزرسانی برنامه را باز کنید");
            return rows;
        }

        List<String> schedule = new ArrayList<>();
        JSONArray birthdays = dates.optJSONArray(date);
        if (birthdays != null) for (int index = 0; index < birthdays.length(); index++) {
            String name = birthdays.optString(index);
            if (!name.isEmpty()) schedule.add("🎂 " + name);
        }
        JSONArray events = data.optJSONArray("events");
        if (events != null) for (int index = 0; index < events.length(); index++) {
            JSONObject event = events.optJSONObject(index);
            if (event != null && date.equals(event.optString("date")) && !event.optString("title").isEmpty()) {
                schedule.add("✦ " + event.optString("title"));
            }
        }
        if (schedule.isEmpty()) schedule.add(english ? "Nothing planned for today" : "برای امروز چیزی ثبت نشده است");

        JSONObject weather = data.optJSONObject("weather");
        long weatherTime = weather == null ? 0 : weather.optLong("time");
        String weatherLine = weatherTime > 0 && weatherTime <= now && date.equals(day(weatherTime)) ? weather.optString(compact ? "compact" : "label", weather.optString("label")) : "";
        int weatherRows = weatherLine.isEmpty() ? 0 : 1;

        List<String> extraRows = new ArrayList<>();
        JSONObject extras = data.optJSONObject("extras");
        if (extras != null && (hasPurchase || data.optLong("codeUntil") > now)) {
            appendSummary(extraRows, extras.optJSONObject("tasks"), english ? "Tasks" : "کارها", english);
            appendSummary(extraRows, extras.optJSONObject("lists"), english ? "Lists" : "لیست‌ها", english);
            JSONArray habits = extras.optJSONArray("habits");
            if (habits != null) extraRows.add(habitSummary(habits, date, english));
            appendSummary(extraRows, extras.optJSONObject("notes"), english ? "Notes" : "یادداشت‌ها", english);
        }

        int limit = Math.max(1, capacity);
        int scheduleCount = Math.min(schedule.size(), Math.max(1, limit - extraRows.size() - weatherRows));
        rows.addAll(schedule.subList(0, scheduleCount));
        if (schedule.size() > scheduleCount) {
            rows.set(scheduleCount - 1, rows.get(scheduleCount - 1) + "  +" + number(schedule.size() - scheduleCount, english));
        }
        if (weatherRows > 0 && rows.size() < limit) rows.add(weatherLine);
        int extraCount = Math.min(extraRows.size(), limit - rows.size());
        rows.addAll(extraRows.subList(0, extraCount));
        return rows;
    }

    private static void appendSummary(List<String> rows, JSONObject summary, String label, boolean english) {
        if (summary == null) return;
        rows.add(summary(label, summary.optString("first"), summary.optInt("count"), english));
    }

    private static String habitSummary(JSONArray habits, String date, boolean english) {
        int pending = 0;
        String first = "";
        for (int index = 0; index < habits.length(); index++) {
            JSONObject habit = habits.optJSONObject(index);
            if (habit == null || habit.optString("startDate").compareTo(date) > 0) continue;
            JSONObject counts = habit.optJSONObject("counts");
            int count = counts == null ? 0 : Math.max(0, counts.optInt(date));
            int target = habit.optInt("target", 1);
            if (count >= target) continue;
            if (pending++ == 0) first = habit.optString("title") + " " + number(count, english) + "/" + number(target, english);
        }
        return summary(english ? "Habits" : "عادت‌ها", first, pending, english);
    }

    private static String summary(String label, String first, int count, boolean english) {
        return label + " · " + (count == 0 ? (english ? "No items" : "بدون مورد")
            : first + (count > 1 ? "  +" + number(count - 1, english) : ""));
    }

    private static String number(int value, boolean english) {
        String text = String.valueOf(value);
        if (english) return text;
        StringBuilder result = new StringBuilder();
        for (int index = 0; index < text.length(); index++) result.append((char) ('۰' + text.charAt(index) - '0'));
        return result.toString();
    }
}
