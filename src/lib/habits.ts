import { readData } from '@/lib/backupStorage';
import { Capacitor } from '@capacitor/core';
import { nextRepeatingReminder, reminderSyncMessage, syncReminderFamily, type ReminderCandidate } from './reminderSync';
import { tr } from './language';

export type Habit = { id: string; notificationId: number; title: string; target: number; reminder: string | null; counts: Record<string, number>; startDate?: string; time?: string; water?: boolean };
export function habitTime(habit: Habit): string | null { const time = habit.time ?? habit.reminder; return time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null; }
export function isWaterHabit(habit: Habit): boolean { return habit.water ?? /(?:نوشیدن\s*آب|آب\s*خوردن|drinking\s*water|drink\s*water)/i.test(habit.title); }
export const habitKey = 'extra-habits';
export function readStoredHabits(): Habit[] {
  const value: unknown = JSON.parse(readData(habitKey) ?? '[]');
  if (!Array.isArray(value)) throw new Error('Invalid stored habits');
  return value.filter(habit => habit && typeof habit.id === 'string' && typeof habit.title === 'string' && Number.isInteger(habit.notificationId) && Number.isFinite(habit.target) && habit.target > 0 && habit.counts && typeof habit.counts === 'object');
}
export function loadHabits(): Habit[] {
  try { return readStoredHabits(); } catch { return []; }
}
export function localDay(date = new Date()): string { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
export function streak(habit: Habit, now = new Date()): number {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if ((habit.counts[localDay(date)] || 0) < habit.target) date.setDate(date.getDate() - 1);
  let count = 0;
  while ((habit.counts[localDay(date)] || 0) >= habit.target) { count++; date.setDate(date.getDate() - 1); }
  return count;
}
export async function syncHabitReminders(habits: Habit[], request = false): Promise<string | null> {
  const result = await syncReminderFamily('habit', now => habitCandidates(habits, now), request);
  return reminderSyncMessage(result, {
    unsupported: 'یادآوری عادت‌ها فقط در نسخه نصب‌شده در دسترس است.',
    permission: 'برای یادآوری عادت‌ها، اجازه اعلان را فعال کنید.',
    failed: 'ثبت یادآوری عادت‌ها ممکن نشد؛ تنظیمات اعلان را بررسی کنید.',
  });
}

export function habitCandidates(habits: Habit[], now: Date): ReminderCandidate[] {
  const android = Capacitor.getPlatform() === 'android';
  return habits.flatMap(habit => {
    if (!habit.reminder || !/^([01]\d|2[0-3]):[0-5]\d$/.test(habit.reminder)) return [];
    const [hour, minute] = habit.reminder.split(':').map(Number);
    return [{
      recordId: habit.id,
      nextAt: nextRepeatingReminder(now, hour, minute),
      notification: {
        id: habit.notificationId, title: tr('یادآوری عادت'), body: habit.title,
        ...(android ? { channelId: 'habits', smallIcon: 'ic_stat_birthday' } : {}),
        schedule: { on: { hour, minute }, allowWhileIdle: true },
        extra: { kind: 'habit', habitId: habit.id },
      },
    }];
  });
}
