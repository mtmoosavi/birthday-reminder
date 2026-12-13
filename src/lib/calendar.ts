import { readData, writeData } from '@/lib/backupStorage';
import { Capacitor } from '@capacitor/core';
import { reminderSyncMessage, syncReminderFamily, type ReminderCandidate } from './reminderSync';
import { tr } from './language';

export type CalendarEvent = { id: string; notificationId: number; title: string; date: string; time: string; reminder: boolean; kind?: 'personal' };
const key = 'calendar-events';

export function readStoredCalendarEvents(): CalendarEvent[] {
  const value: unknown = JSON.parse(readData(key) ?? '[]');
  if (!Array.isArray(value)) throw new Error('Invalid stored calendar events');
  return value.filter(event => event && typeof event.id === 'string' && typeof event.title === 'string' && typeof event.date === 'string' && typeof event.time === 'string' && Number.isInteger(event.notificationId));
}
export function loadCalendarEvents(): CalendarEvent[] {
  try { return readStoredCalendarEvents(); } catch { return []; }
}

export function saveCalendarEvents(events: CalendarEvent[]) { writeData(key, JSON.stringify(events)); }

export async function syncCalendarReminders(events: CalendarEvent[], request = false): Promise<string | null> {
  const result = await syncReminderFamily('calendar', now => calendarCandidates(events, now), request);
  return reminderSyncMessage(result, {
    unsupported: 'یادآوری در نسخه نصب‌شده گوشی فعال می‌شود.',
    permission: 'برای یادآوری تقویم، اجازه اعلان را فعال کنید.',
    failed: 'ثبت یادآوری تقویم ممکن نشد؛ تنظیمات اعلان را بررسی کنید.',
  });
}

export function calendarCandidates(events: CalendarEvent[], now: Date): ReminderCandidate[] {
  const android = Capacitor.getPlatform() === 'android';
  return events.flatMap(event => {
    const at = new Date(`${event.date}T${event.time}`);
    if (!event.reminder || !(at > now)) return [];
    return [{
      recordId: event.id, nextAt: at.getTime(),
      notification: {
        id: event.notificationId, title: tr('یادآوری تقویم'), body: event.title,
        ...(android ? { channelId: 'calendar', smallIcon: 'ic_stat_birthday' } : {}),
        schedule: { at, allowWhileIdle: true },
        extra: { kind: 'calendar', eventId: event.id },
      },
    }];
  });
}
