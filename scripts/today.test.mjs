import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function load(file) {
  const { outputFiles } = await build({ entryPoints: [file], bundle: true, format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}

const { buildTodaySchedule, clockHourProximity, groupClockMarkers } = await load('src/lib/todaySchedule.ts');
const { birthdayNotificationCopy } = await load('src/lib/notificationCopy.ts');

test('Up next includes every same-minute item and skips completed habits', () => {
  const rows = [
    { id: 'completed', time: '14:10', completed: true },
    { id: 'later', time: '15:02' },
    { id: 'birthday event', time: '14:30' },
    { id: 'past', time: '14:00' },
    { id: 'habit', time: '14:30' },
    { id: 'untimed' },
    { id: 'invalid', time: '24:00' },
  ];
  const ids = entries => entries.map(({ id }) => id);
  const { timed, next } = buildTodaySchedule(rows, 14 * 60 + 15);
  assert.deepEqual(ids(timed), ['past', 'birthday event', 'habit', 'later']);
  assert.deepEqual(ids(next), ['birthday event', 'habit']);
  assert.deepEqual(ids(buildTodaySchedule(rows, 14 * 60 + 30).next), ids(next));
  assert.deepEqual(buildTodaySchedule(rows, 15 * 60 + 3).next, []);
});

test('clock markers combine exact ties and near collisions across midnight', () => {
  const timed = [1, 200, 200, 230, 720, 1438].map(minute => ({ minute }));
  assert.deepEqual(groupClockMarkers(timed, 45), [
    { minute: 1438, count: 2 }, { minute: 200, count: 3 }, { minute: 720, count: 1 },
  ]);
  assert.deepEqual(groupClockMarkers(timed, 20), [
    { minute: 1438, count: 2 }, { minute: 200, count: 2 }, { minute: 230, count: 1 }, { minute: 720, count: 1 },
  ]);
});

test('hour proximity fades over two hours and wraps around midnight', () => {
  assert.equal(clockHourProximity(0, 0), 1);
  assert.equal(clockHourProximity(0, 60), .5);
  assert.equal(clockHourProximity(0, 1380), .5);
  assert.equal(clockHourProximity(0, 120), 0);
  assert.equal(clockHourProximity(0, 1320), 0);
  assert.equal(clockHourProximity(12, 9 * 60), 0);
});

test('native birthday payload uses the chosen language and keeps a custom note', () => {
  const birthday = { name: 'مینا' };
  assert.match(birthdayNotificationCopy(birthday, 0, 'en').title, /مینا.*birthday!/u);
  assert.match(birthdayNotificationCopy(birthday, 1, 'en').body, /tomorrow/u);
  assert.match(birthdayNotificationCopy(birthday, 10, 'en').body, /10 days/u);
  assert.match(birthdayNotificationCopy(birthday, 0, 'fa').title, /امروز تولد/u);
  assert.match(birthdayNotificationCopy(birthday, 1, 'fa').body, /فردا/u);
  assert.match(birthdayNotificationCopy(birthday, 10, 'fa').body, /۱۰ روز/u);
  for (const language of ['fa', 'en']) assert.equal(birthdayNotificationCopy({ ...birthday, note: '  Pick up هدیه  ' }, 0, language).body, 'Pick up هدیه');
});
