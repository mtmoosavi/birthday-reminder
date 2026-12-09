import { jalaliToDate, toJalali } from './jalali';
import type { Habit } from './habits';

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseDay(key: unknown): Date | null {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return dayKey(date) === key ? date : null;
}

export function habitInsights(habit: Pick<Habit, 'counts' | 'target' | 'startDate'>, now = new Date()) {
  const today = dayKey(now);
  const recordedStart = parseDay(habit.startDate);
  const firstRecord = Object.keys(habit.counts).filter(key => parseDay(key) && key <= today).sort()[0];
  const start = recordedStart ? dayKey(recordedStart) : firstRecord ?? null;
  const estimated = !recordedStart;
  const currentJalali = toJalali(now);
  const monthStart = dayKey(jalaliToDate(currentJalali.year, currentJalali.month, 1));
  const yearStart = dayKey(jalaliToDate(currentJalali.year, 1, 1));
  let current = 0, best = 0, run = 0, monthDone = 0, monthDays = 0, yearDone = 0, yearDays = 0;
  if (start && start <= today) {
    const date = parseDay(start)!;
    while (dayKey(date) <= today) {
      const key = dayKey(date);
      const done = typeof habit.counts[key] === 'number' && habit.counts[key] >= habit.target;
      if (key !== today || done) {
        run = done ? run + 1 : 0;
        best = Math.max(best, run);
        if (key >= monthStart) { monthDays++; if (done) monthDone++; }
        if (key >= yearStart) { yearDays++; if (done) yearDone++; }
      }
      date.setDate(date.getDate() + 1);
    }
    current = run;
  }
  return { start, estimated, current, best, month: { done: monthDone, days: monthDays }, year: { done: yearDone, days: yearDays } };
}
