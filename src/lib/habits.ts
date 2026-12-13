import { readData, writeData } from '@/lib/backupStorage';
import { Capacitor } from '@capacitor/core';
import { nextRepeatingReminder, reminderSyncMessage, syncReminderFamily, type ReminderCandidate } from './reminderSync';
import { tr } from './language';
import { habitGoal, habitInsights } from './habitInsights';
import { localDay, parseLocalDay } from './trackingDates';

export { localDay } from './trackingDates';

export type Habit = { id: string; notificationId: number; title: string; target: number; reminder: string | null; counts: Record<string, number>; targetsByDay?: Record<string, number>; startDate?: string; time?: string; water?: boolean };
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
export function saveHabits(habits: Habit[]) {
  writeData(habitKey, JSON.stringify(habits));
}

export type HabitCountChange = {
  id: string;
  date: string;
  previous: number | undefined;
  count: number | undefined;
};

export function saveHabitCount({ id, date, previous, count }: HabitCountChange): boolean {
  if (!parseLocalDay(date) || date > localDay() || previous === count) return false;
  const habits = readStoredHabits();
  const habit = habits.find(item => item.id === id);
  if (!habit || habit.counts[date] !== previous || (habit.startDate && date < habit.startDate)) return false;
  if (count !== undefined && (!Number.isFinite(count) || count < 0)) return false;
  const counts = { ...habit.counts };
  const targetsByDay = { ...habit.targetsByDay };
  if (count === undefined) {
    delete counts[date];
    delete targetsByDay[date];
  } else {
    counts[date] = count;
    targetsByDay[date] = habitGoal(habit, date);
  }
  saveHabits(habits.map(item => item.id === id ? { ...item, counts, targetsByDay } : item));
  return true;
}

export function streak(habit: Habit, now = new Date()): number {
  return habitInsights(habit, now).current;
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
