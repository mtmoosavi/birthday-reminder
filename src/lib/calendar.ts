import { readData, writeData } from '@/lib/backupStorage';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ensureNotificationPermission } from './notifications';
import { tr } from './language';

export type CalendarEvent = { id: string; notificationId: number; title: string; date: string; time: string; reminder: boolean };
const key = 'calendar-events';
let queue: Promise<string | null> = Promise.resolve(null);

export function loadCalendarEvents(): CalendarEvent[] {
  try { const value = JSON.parse(readData(key) || '[]'); return Array.isArray(value) ? value.filter(event => event && typeof event.id === 'string' && typeof event.title === 'string' && typeof event.date === 'string' && typeof event.time === 'string' && Number.isInteger(event.notificationId)) : []; } catch { return []; }
}

export function saveCalendarEvents(events: CalendarEvent[]) { writeData(key, JSON.stringify(events)); }

export function syncCalendarReminders(events: CalendarEvent[], request = false): Promise<string | null> {
  queue = queue.catch(() => null).then(async () => {
    const enabled = events.filter(event => event.reminder && new Date(`${event.date}T${event.time}`).getTime() > Date.now());
    if (!Capacitor.isNativePlatform()) return enabled.length ? 'یادآوری در نسخه نصب‌شده گوشی فعال می‌شود.' : null;
    try {
      const permission = request && enabled.length ? await ensureNotificationPermission() : (await LocalNotifications.checkPermissions()).display;
      const pending = await LocalNotifications.getPending();
      const old = pending.notifications.filter(notification => notification.extra?.kind === 'calendar');
      if (old.length) await LocalNotifications.cancel({ notifications: old.map(notification => ({ id: notification.id })) });
      if (!enabled.length) return null;
      if (permission !== 'granted') return 'برای یادآوری تقویم، اجازه اعلان را فعال کنید.';
      const android = Capacitor.getPlatform() === 'android';
      if (android) await LocalNotifications.createChannel({ id: 'calendar', name: tr('یادآوری تقویم'), importance: 4, vibration: true });
      const available = android ? 500 : Math.max(0, 64 - pending.notifications.length + old.length);
      const used = new Set(pending.notifications.filter(notification => notification.extra?.kind !== 'calendar').map(notification => notification.id));
      const notifications = [...enabled].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`)).slice(0, available).map(event => { let id = event.notificationId; while (used.has(id)) id = id === 1_499_999_999 ? 1_000_000_000 : id + 1; used.add(id); return { id, title: tr('یادآوری تقویم'), body: event.title, ...(android ? { channelId: 'calendar', smallIcon: 'ic_stat_birthday' } : {}), schedule: { at: new Date(`${event.date}T${event.time}`), allowWhileIdle: true }, extra: { kind: 'calendar', eventId: event.id } }; });
      if (notifications.length) await LocalNotifications.schedule({ notifications });
      return notifications.length < enabled.length ? 'فضای اعلان برای همه یادآوری‌ها کافی نیست.' : null;
    } catch { return 'ثبت یادآوری تقویم ممکن نشد؛ تنظیمات اعلان را بررسی کنید.'; }
  });
  return queue;
}
