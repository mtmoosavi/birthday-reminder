import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ensureNotificationPermission } from './notifications';
import { tr } from './language';

export type NoteRepeat = 'once' | 'daily' | 'weekly';
export type RemindableNote = { id: string; title: string; text: string; reminder?: string; reminderRepeat?: NoteRepeat; notificationId?: number };
let queue: Promise<string | null> = Promise.resolve(null);

export function syncNoteReminders(notes: RemindableNote[], request = false): Promise<string | null> {
  queue = queue.catch(() => null).then(async () => {
    const enabled = notes.filter(note => { const when = note.reminder ? new Date(note.reminder).getTime() : NaN; return note.notificationId && Number.isFinite(when) && (when > Date.now() || note.reminderRepeat === 'daily' || note.reminderRepeat === 'weekly'); });
    if (!Capacitor.isNativePlatform()) return enabled.length ? 'یادآوری زمانی در نسخه نصب‌شده فعال می‌شود.' : null;
    try {
      const permission = request && enabled.length ? await ensureNotificationPermission() : (await LocalNotifications.checkPermissions()).display;
      const pending = await LocalNotifications.getPending();
      const old = pending.notifications.filter(notification => notification.extra?.kind === 'note');
      if (old.length) await LocalNotifications.cancel({ notifications: old.map(notification => ({ id: notification.id })) });
      if (!enabled.length) return null;
      if (permission !== 'granted') return 'برای یادآوری یادداشت‌ها، اجازه اعلان را فعال کنید.';
      if (Capacitor.getPlatform() === 'android') await LocalNotifications.createChannel({ id: 'notes', name: tr('یادآوری یادداشت‌ها'), importance: 4, vibration: true });
      const available = Capacitor.getPlatform() === 'ios' ? Math.max(0, 64 - (pending.notifications.length - old.length)) : 500;
      const notifications = enabled.slice(0, available).map(note => { const date = new Date(note.reminder!); const on = { hour: date.getHours(), minute: date.getMinutes(), ...(note.reminderRepeat === 'weekly' ? { weekday: date.getDay() + 1 } : {}) }; return { id: note.notificationId!, title: note.title || tr('یادآوری یادداشت'), body: note.text || note.title || tr('یادداشت خود را ببینید'), ...(Capacitor.getPlatform() === 'android' ? { channelId: 'notes', smallIcon: 'ic_stat_birthday' } : {}), schedule: note.reminderRepeat === 'daily' || note.reminderRepeat === 'weekly' ? { on, allowWhileIdle: true } : { at: date, allowWhileIdle: true }, extra: { kind: 'note', noteId: note.id } }; });
      if (notifications.length) await LocalNotifications.schedule({ notifications });
      return notifications.length < enabled.length ? 'فضای اعلان برای همه یادآوری‌ها کافی نیست.' : null;
    } catch { return 'ثبت یادآوری یادداشت ممکن نشد؛ تنظیمات اعلان را بررسی کنید.'; }
  });
  return queue;
}
