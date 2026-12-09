package com.mtmoosavi.birthdayreminder;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.Calendar;
import java.util.GregorianCalendar;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.junit.Test;

public class TodayWidgetContentTest {
    private static final long NOW = new GregorianCalendar(2026, Calendar.NOVEMBER, 29, 12, 0).getTimeInMillis();
    private static final long TOMORROW = new GregorianCalendar(2026, Calendar.NOVEMBER, 30, 12, 0).getTimeInMillis();
    private static final String TODAY_DATE = TodayWidgetContent.day(NOW);
    private static final String TOMORROW_DATE = TodayWidgetContent.day(TOMORROW);

    private JSONObject snapshot() throws JSONException {
        return new JSONObject().put("language", "en")
            .put("dates", new JSONObject()
                .put(TODAY_DATE, new JSONArray().put("Today birthday"))
                .put(TOMORROW_DATE, new JSONArray().put("Tomorrow birthday")))
            .put("events", new JSONArray()
                .put(new JSONObject().put("title", "Today event").put("date", TODAY_DATE))
                .put(new JSONObject().put("title", "Tomorrow event").put("date", TOMORROW_DATE)))
            .put("weather", new JSONObject().put("time", NOW - 1000).put("label", "12°C"))
            .put("habits", new JSONArray().put(new JSONObject().put("title", "Legacy habit")))
            .put("extras", new JSONObject()
                .put("tasks", new JSONObject().put("count", 2).put("first", "First task"))
                .put("lists", new JSONObject().put("count", 1).put("first", "Shopping")));
    }

    @Test public void layoutAdaptsToWidthHeightAndFontScale() throws JSONException {
        assertEquals(1, TodayWidgetContent.columnCount(180, 110));
        assertEquals(1, TodayWidgetContent.columnCount(400, 110));
        assertEquals(2, TodayWidgetContent.columnCount(360, 160));
        assertTrue(TodayWidgetContent.rowsPerColumn(220, 1f) > TodayWidgetContent.rowsPerColumn(110, 1f));
        assertTrue(TodayWidgetContent.rowsPerColumn(160, 1.5f) < TodayWidgetContent.rowsPerColumn(160, 1f));
        assertEquals(1, TodayWidgetContent.rows(snapshot(), true, NOW, 1).size());
    }

    @Test public void compactPersianWidgetKeepsScheduleAndLocalizedCount() throws JSONException {
        JSONObject data = snapshot().put("language", "fa");
        assertEquals(List.of("🎂 Today birthday  +۱"), TodayWidgetContent.rows(data, true, NOW, 1, true));
        assertTrue(TodayWidgetContent.rows(data, true, NOW, 7, false).stream().anyMatch(line -> line.startsWith("کارها")));
    }

    @Test public void freeWidgetShowsOnlyTodaysScheduleAndWeather() throws JSONException {
        JSONObject data = snapshot();
        assertEquals(List.of("🎂 Today birthday", "✦ Today event", "12°C"), TodayWidgetContent.rows(data, false, NOW, 7));
        assertEquals(List.of("🎂 Tomorrow birthday", "✦ Tomorrow event"), TodayWidgetContent.rows(data, false, TOMORROW, 7));
    }

    @Test public void narrowWidgetUsesCompactWeather() throws JSONException {
        JSONObject data = snapshot();
        data.getJSONObject("weather").put("compact", "12°C").put("label", "12°C · Tehran");
        assertTrue(TodayWidgetContent.rows(data, false, NOW, 2, true).contains("12°C"));
        assertTrue(TodayWidgetContent.rows(data, false, NOW, 7, false).contains("12°C · Tehran"));
    }

    @Test public void purchaseOrValidFullCodeShowsOnlySelectedSections() throws JSONException {
        JSONObject data = snapshot();
        List<String> paid = TodayWidgetContent.rows(data, true, NOW, 7);
        assertTrue(paid.contains("Tasks · First task  +1"));
        assertTrue(paid.contains("Lists · Shopping"));
        assertFalse(paid.stream().anyMatch(line -> line.startsWith("Habits") || line.startsWith("Notes")));
        data.put("codeUntil", NOW + 1000);
        assertEquals(paid, TodayWidgetContent.rows(data, false, NOW, 7));
        assertEquals(3, TodayWidgetContent.rows(data, false, NOW + 1000, 7).size());
        assertEquals(List.of("🎂 Today birthday  +1", "12°C"), TodayWidgetContent.rows(data, true, NOW, 2));
    }

    @Test public void habitSummarySkipsFinishedAndFutureHabits() throws JSONException {
        JSONObject data = snapshot();
        data.getJSONObject("extras").put("habits", new JSONArray()
            .put(new JSONObject().put("title", "Finished").put("target", 1).put("counts", new JSONObject().put(TODAY_DATE, 1)))
            .put(new JSONObject().put("title", "Future").put("startDate", TOMORROW_DATE).put("target", 2))
            .put(new JSONObject().put("title", "Stretching").put("startDate", TODAY_DATE).put("target", 3).put("counts", new JSONObject().put(TODAY_DATE, 1))));
        assertTrue(TodayWidgetContent.rows(data, true, NOW, 7).contains("Habits · Stretching 1/3"));
    }
}
