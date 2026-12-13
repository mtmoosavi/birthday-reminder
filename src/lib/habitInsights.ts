import { jalaliToDate, toJalali } from './jalali';
import type { Habit } from './habits';
import { localDay as dayKey, parseLocalDay as parseDay } from './trackingDates';

export function habitGoal(habit: Pick<Habit, 'target' | 'targetsByDay'>, date: string): number {
  const target = habit.targetsByDay?.[date];
  return typeof target === 'number' && Number.isFinite(target) && target > 0 ? target : habit.target;
}

export function habitInsights(habit: Pick<Habit, 'counts' | 'target' | 'targetsByDay' | 'startDate'>, now = new Date()) {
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
      const done = typeof habit.counts[key] === 'number' && habit.counts[key] >= habitGoal(habit, key);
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
