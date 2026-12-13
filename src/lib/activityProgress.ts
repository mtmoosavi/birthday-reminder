import type { Habit } from './habits';
import { prayerCounts, prayers, type PrayerData } from './prayerTracking';
import { parseLocalDay, shiftLocalDay } from './trackingDates';

type ActivityKind = 'prayers' | 'habits' | 'contacts' | 'tasks';
type DayActivity = Record<ActivityKind, number>;

export function activityProgress(prayer: PrayerData, habits: Habit[], today: string, contacts: readonly string[] = [], tasks: readonly string[] = []) {
  const byDate = new Map<string, DayActivity>();
  const add = (date: string, kind: ActivityKind, amount: number) => {
    if (amount <= 0 || date > today || !parseLocalDay(date)) return;
    const totals = byDate.get(date) ?? { prayers: 0, habits: 0, contacts: 0, tasks: 0 };
    totals[kind] += amount;
    byDate.set(date, totals);
  };

  for (const date of Object.keys(prayer.days)) {
    if (date >= prayer.start) add(date, 'prayers', prayerCounts(prayer, date).done);
    for (const name of prayers) {
      // Legacy make-up entries have no completion date.
      const performed = prayer.makeupDates?.[date]?.[name];
      if (performed && performed > date && prayer.days[date]?.[name] === 'paid') add(performed, 'prayers', 1);
    }
  }
  for (const habit of habits) {
    for (const [date, count] of Object.entries(habit.counts)) {
      if (Number.isFinite(count) && count > 0) add(date, 'habits', 1);
    }
  }
  for (const date of contacts) add(date, 'contacts', 1);
  for (const date of tasks) add(date, 'tasks', 1);

  const history = [...byDate.entries()].sort(([first], [second]) => first.localeCompare(second));
  const firstDay = history[0]?.[0];
  let best = 0;
  let run = 0;
  let previous = '';
  let sevenDays = '';
  for (const [date] of history) {
    run = date === shiftLocalDay(previous, 1) ? run + 1 : 1;
    best = Math.max(best, run);
    if (run === 7 && !sevenDays) sevenDays = date;
    previous = date;
  }
  const current = previous === today || previous === shiftLocalDay(today, -1) ? run : 0;
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = shiftLocalDay(today, index - 6);
    return { date, active: byDate.has(date) };
  });
  return { current, best, week, history: history.reverse(), firstDay, sevenDays };
}
