import { readData } from '@/lib/backupStorage';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ensureNotificationPermission } from './notifications';
import { tr } from './language';

export type Habit = { id: string; notificationId: number; title: string; target: number; reminder: string | null; counts: Record<string, number>; startDate?: string; time?: string; water?: boolean };
export function habitTime(habit: Habit): string | null { const time = habit.time ?? habit.reminder; return time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null; }
export function isWaterHabit(habit: Habit): boolean { return habit.water ?? /(?:نوشیدن\s*آب|آب\s*خوردن|drinking\s*water|drink\s*water)/i.test(habit.title); }
export const habitKey = 'extra-habits';
export function loadHabits(): Habit[] {
  try { const value = JSON.parse(readData(habitKey) || '[]'); return Array.isArray(value) ? value.filter((habit): habit is Habit => habit && typeof habit.id === 'string' && typeof habit.title === 'string' && Number.isInteger(habit.notificationId) && Number.isFinite(habit.target) && habit.target > 0 && habit.counts && typeof habit.counts === 'object') : []; } catch { return []; }
}
export function localDay(date = new Date()): string { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
export function streak(habit: Habit, now = new Date()): number {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if ((habit.counts[localDay(date)] || 0) < habit.target) date.setDate(date.getDate() - 1);
  let count = 0;
  while ((habit.counts[localDay(date)] || 0) >= habit.target) { count++; date.setDate(date.getDate() - 1); }
  return count;
}
let queue: Promise<string | null> = Promise.resolve(null);
export function syncHabitReminders(habits: Habit[], request = false): Promise<string | null> {
  queue = queue.catch(() => null).then(async () => {
    const enabled = habits.filter(habit => habit.reminder && /^([01]\d|2[0-3]):[0-5]\d$/.test(habit.reminder));
    if (!Capacitor.isNativePlatform()) return enabled.length ? 'یادآوری عادت‌ها فقط در نسخه نصب‌شده در دسترس است.' : null;
    try {
      const permission = request && enabled.length ? await ensureNotificationPermission() : (await LocalNotifications.checkPermissions()).display;
      const pending = await LocalNotifications.getPending();
      const previous = pending.notifications.filter(item => item.extra?.kind === 'habit');
      if (previous.length) await LocalNotifications.cancel({ notifications: previous.map(item => ({ id: item.id })) });
      if (!enabled.length) return null;
      if (permission !== 'granted') return 'برای یادآوری عادت‌ها، اجازه اعلان را فعال کنید.';
      if (Capacitor.getPlatform() === 'android') await LocalNotifications.createChannel({ id: 'habits', name: tr('یادآوری عادت‌ها'), importance: 4, vibration: true });
      const available = Capacitor.getPlatform() === 'ios' ? Math.max(0, 64 - (pending.notifications.length - previous.length)) : 500;
      const notifications = enabled.slice(0, available).map(habit => { const [hour, minute] = habit.reminder!.split(':').map(Number); return { id: habit.notificationId, title: tr('یادآوری عادت'), body: habit.title, ...(Capacitor.getPlatform() === 'android' ? { channelId: 'habits', smallIcon: 'ic_stat_birthday' } : {}), schedule: { on: { hour, minute }, allowWhileIdle: true }, extra: { kind: 'habit', habitId: habit.id } }; });
      if (notifications.length) await LocalNotifications.schedule({ notifications });
      return notifications.length < enabled.length ? 'فضای اعلان برای همه یادآوری‌ها کافی نیست.' : null;
    } catch { return 'ثبت یادآوری عادت‌ها ممکن نشد؛ تنظیمات اعلان را بررسی کنید.'; }
  });
  return queue;
}
