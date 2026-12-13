import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    contents: [
      "export * from './src/lib/activityProgress.ts';",
      "export * from './src/lib/backup.ts';",
      "export * from './src/lib/backupStorage.ts';",
      "export * from './src/lib/habits.ts';",
      "export * from './src/lib/habitInsights.ts';",
      "export * from './src/lib/prayerTracking.ts';",
      "export * from './src/lib/trackingDates.ts';",
    ].join('\n'),
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  write: false,
});
const {
  activityProgress, createBackup, habitInsights, localDay, missedPrayers, parseBackup, readPrayerData,
  readStoredHabits, replaceData, saveHabitCount, saveHabits, savePrayerChange, shiftLocalDay,
} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

function storage() {
  const entries = new Map();
  const localStorage = {
    failWrites: false,
    getItem: key => entries.get(key) ?? null,
    setItem(key, value) {
      if (this.failWrites) throw new Error('storage full');
      entries.set(key, String(value));
    },
    removeItem: key => entries.delete(key),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: localStorage, configurable: true });
  globalThis.window = new EventTarget();
  return localStorage;
}

test('progress counts a real active day once and preserves yesterday until today is completed', () => {
  const today = '2024-03-05';
  const prayer = {
    start: '2024-02-27',
    days: { '2024-02-27': { صبح: 'done', ظهر: 'done' }, '2024-02-28': { عشا: 'paid' } },
  };
  const water = {
    target: 8,
    counts: { '2024-02-28': 1, '2024-02-29': 7, '2024-03-01': 0, '2024-03-02': 3, '2024-03-06': 8, '2024-02-30': 8 },
  };
  const result = activityProgress(prayer, [water], today, ['2024-03-01', '2024-03-02'], ['2024-03-03', '2024-03-04']);
  assert.equal(result.firstDay, '2024-02-27');
  assert.equal(result.sevenDays, '2024-03-04');
  assert.equal(result.current, 7);
  assert.equal(result.best, 7);
  assert.equal(result.week.filter(day => day.active).length, 6);
  assert.deepEqual(result.history.at(-1), ['2024-02-27', { prayers: 2, habits: 0, contacts: 0, tasks: 0 }]);
  assert.equal(activityProgress(prayer, [water], '2024-03-08').current, 0);
  assert.equal(activityProgress(prayer, [], today).history.length, 1);
});

test('prayer logging preserves the original missed date, rejects duplicate writes and supports undo', () => {
  const local = storage();
  const today = localDay();
  const yesterday = shiftLocalDay(today, -1);
  local.setItem('prayer-tracker', JSON.stringify({ start: yesterday, days: { [yesterday]: { مغرب: 'done' } } }));
  const payment = { date: yesterday, prayer: 'صبح', previous: undefined, status: 'paid', performed: today };
  assert.equal(missedPrayers(readPrayerData(), today).صبح.count, 1);
  assert.equal(savePrayerChange(payment), true);
  assert.equal(savePrayerChange(payment), false);
  assert.equal(missedPrayers(readPrayerData(), today).صبح.count, 0);
  assert.equal(activityProgress(readPrayerData(), [], today).history[0][0], today);
  const source = parseBackup(JSON.stringify(createBackup()));
  replaceData(source.data);
  assert.equal(readPrayerData().makeupDates[yesterday].صبح, today);
  assert.equal(savePrayerChange({ ...payment, previous: 'paid', status: undefined, performed: undefined }), true);
  assert.equal(activityProgress(readPrayerData(), [], today).history.length, 1);
  assert.equal(readPrayerData().days[yesterday].مغرب, 'done');
});

test('habit changes commit first, preserve earlier targets, and leave storage intact on failure', () => {
  const local = storage();
  const date = localDay();
  const yesterday = shiftLocalDay(date, -1);
  const habit = { id: 'water', notificationId: 2000000001, title: 'Water', target: 8, startDate: yesterday, reminder: null, counts: { [yesterday]: 1 }, targetsByDay: { [yesterday]: 1 } };
  saveHabits([habit]);
  const log = { id: habit.id, date, previous: undefined, count: 1 };
  assert.equal(saveHabitCount(log), true);
  assert.equal(saveHabitCount(log), false);
  assert.equal(habitInsights(readStoredHabits()[0]).current, 1);
  const backup = parseBackup(JSON.stringify(createBackup()));
  replaceData(backup.data);
  assert.equal(readStoredHabits()[0].targetsByDay[date], 8);
  local.failWrites = true;
  const undo = { ...log, previous: 1, count: undefined };
  assert.throws(() => saveHabitCount(undo), /storage full/);
  assert.equal(readStoredHabits()[0].counts[date], 1);
  local.failWrites = false;
  assert.equal(saveHabitCount(undo), true);
  assert.equal(readStoredHabits()[0].counts[date], undefined);
  assert.equal(readStoredHabits()[0].counts[yesterday], 1);
});
