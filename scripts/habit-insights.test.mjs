import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({ entryPoints: ['src/lib/habitInsights.ts'], bundle: true, format: 'esm', write: false });
const { habitInsights } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const day = (year, month, date) => new Date(year, month - 1, date, 12);

test('streaks and rates count missed days, exclude incomplete today and ignore future records', () => {
  const habit = { startDate: '2024-03-19', target: 2, counts: { '2024-03-19': 2, '2024-03-20': 2, '2024-03-22': 2, '2024-03-23': 2, '2024-03-24': 1, '2024-03-25': 2 } };
  const result = habitInsights(habit, day(2024, 3, 24));
  assert.equal(result.current, 2);
  assert.equal(result.best, 2);
  assert.deepEqual(result.month, { done: 3, days: 4 });
  assert.deepEqual(result.year, { done: 3, days: 4 });
  habit.counts['2024-03-24'] = 2;
  const completed = habitInsights(habit, day(2024, 3, 24));
  assert.equal(completed.current, 3);
  assert.equal(completed.best, 3);
  assert.deepEqual(completed.year, { done: 4, days: 5 });
});

test('new, future and legacy starts have explicit boundaries', () => {
  const now = day(2024, 3, 20);
  assert.deepEqual(habitInsights({ startDate: '2024-03-20', counts: {}, target: 1 }, now).month, { done: 0, days: 0 });
  assert.equal(habitInsights({ startDate: '2024-03-21', counts: { '2024-03-21': 1 }, target: 1 }, now).best, 0);
  const legacy = habitInsights({ counts: { '2024-03-18': 0, '2024-03-19': 1, '2024-03-21': 1, '2024-02-30': 1 }, target: 1 }, now);
  assert.equal(legacy.start, '2024-03-18');
  assert.equal(legacy.estimated, true);
  assert.equal(legacy.current, 1);
  assert.equal(habitInsights({ counts: {}, target: 1 }, now).start, null);
});

test('Shamsi month and year boundaries and leap-day transitions are respected', () => {
  const habit = { startDate: '2024-02-28', target: 1, counts: { '2024-02-28': 1, '2024-02-29': 1, '2024-03-01': 1, '2024-03-19': 1, '2024-03-20': 1 } };
  const before = habitInsights(habit, day(2024, 3, 1));
  assert.equal(before.current, 3);
  assert.deepEqual(before.month, { done: 3, days: 3 });
  const newYear = habitInsights(habit, day(2024, 3, 20));
  assert.deepEqual(newYear.month, { done: 1, days: 1 });
  assert.deepEqual(newYear.year, { done: 1, days: 1 });
  assert.equal(newYear.best, 3);
});
