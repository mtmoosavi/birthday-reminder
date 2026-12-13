import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const pending = new Map();
let allowed = true;
globalThis.birthdayTestBridge = {
  checkPermissions: async () => ({ display: allowed ? 'granted' : 'denied' }),
  createChannel: async () => {},
  getPending: async () => ({ notifications: [...pending.values()] }),
  cancel: async ({ notifications }) => { for (const { id } of notifications) pending.delete(id); },
  schedule: async ({ notifications }) => {
    for (const entry of notifications) {
      assert.equal(pending.has(entry.id), false, 'existing notifications must be cancelled before scheduling');
      pending.set(entry.id, entry);
    }
  },
};

const { outputFiles } = await build({
  stdin: {
    contents: "export * from './src/lib/jalali.ts'; export * from './src/lib/notifications.ts';",
    resolveDir: process.cwd(),
  },
  bundle: true, format: 'esm', write: false,
  plugins: [{
    name: 'test-notification-bridge',
    setup(builder) {
      builder.onResolve({ filter: /^@capacitor\/(core|local-notifications)$/ }, ({ path }) => ({ path, namespace: 'birthday-test' }));
      builder.onLoad({ filter: /.*/, namespace: 'birthday-test' }, ({ path }) => ({
        contents: path === '@capacitor/core'
          ? "export const Capacitor = { getPlatform: () => 'android', isNativePlatform: () => true }; export const registerPlugin = () => ({});"
          : 'export const LocalNotifications = globalThis.birthdayTestBridge;',
      }));
    },
  }],
});
const { birthdayOccurrence, birthdayReminderTimes, getDaysUntil, isValidJalaliDate, jalaliToDate, syncScheduledNotifications, toJalali } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const date = (year, month, day) => ({ year, month, day });
const leapBirthday = date(1403, 12, 30);
const reminder = { enabled: true, daysBefore: [1, 0], hour: 8, minute: 45 };

test('validates month length, leap year, and integer date fields', () => {
  for (const valid of [date(1404, 6, 31), date(1404, 7, 30), date(1404, 12, 29), leapBirthday]) {
    assert.equal(isValidJalaliDate(valid), true);
    assert.deepEqual(toJalali(jalaliToDate(valid.year, valid.month, valid.day)), valid);
  }
  for (const invalid of [date(1404, 7, 31), date(1403, 12, 31), date(1404, 12, 30), date(1404, 13, 1), date(1404, 1, 0), date(1404, 1, 1.5), date(0, 1, 1)]) {
    assert.equal(isValidJalaliDate(invalid), false);
    assert.equal(getDaysUntil(invalid, date(1405, 1, 1)), null);
  }
});

test('observes Esfand 30 on the last day of Esfand and crosses Nowruz cleanly', () => {
  assert.deepEqual(birthdayOccurrence(leapBirthday, 1403), date(1403, 12, 30));
  assert.deepEqual(birthdayOccurrence(leapBirthday, 1404), date(1404, 12, 29));
  assert.deepEqual(birthdayOccurrence(leapBirthday, 1408), date(1408, 12, 30));
  assert.equal(getDaysUntil(leapBirthday, date(1404, 12, 28)), 1);
  assert.equal(getDaysUntil(leapBirthday, date(1404, 12, 29)), 0);
  assert.equal(getDaysUntil(leapBirthday, date(1405, 1, 1)), 364);
  assert.equal(getDaysUntil(date(1400, 1, 1), date(1403, 12, 30)), 1);
  assert.equal(getDaysUntil(date(1400, 1, 1), date(1404, 12, 29)), 1);
  assert.deepEqual(toJalali(new Date(2025, 2, 21)), date(1404, 1, 1));
  assert.deepEqual(toJalali(new Date(2026, 2, 21)), date(1405, 1, 1));
});

test('schedules offsets on the correct side of Nowruz at the selected local time', () => {
  const now = new Date(2026, 2, 18, 8, 0);
  const nowruz = birthdayReminderTimes(date(1400, 1, 1), reminder, now);
  assert.deepEqual(nowruz.slice(0, 2).map(entry => entry.when), [
    new Date(2026, 2, 20, 8, 45), new Date(2026, 2, 21, 8, 45),
  ]);
  const esfand = birthdayReminderTimes(leapBirthday, reminder, now);
  assert.deepEqual(esfand.slice(0, 2).map(entry => entry.when), [
    new Date(2026, 2, 19, 8, 45), new Date(2026, 2, 20, 8, 45),
  ]);
  assert.deepEqual(birthdayReminderTimes(date(1404, 12, 30), reminder, now), []);
});

test('editing replaces old alerts, deleting cancels them, and unrelated alerts survive', async () => {
  const today = toJalali(new Date());
  const original = { ...today, month: 1, day: 1, id: 'birthday-1', name: 'Mina', note: 'Bring flowers', reminder };
  const edited = { ...original, name: 'Mina Smith', day: 2 };
  const otherBirthday = { ...original, id: 'birthday-2', name: 'Sara' };
  const task = { id: 55, extra: { kind: 'calendar' } };
  const legacy = { id: 56, extra: { birthdayId: original.id } };
  const alerts = birthday => [...pending.values()].filter(entry => entry.extra?.birthdayId === birthday.id);
  pending.set(task.id, task);
  pending.set(legacy.id, legacy);

  await syncScheduledNotifications([original, otherBirthday], reminder);
  assert.ok(alerts(original).length > 0);
  assert.equal(pending.has(legacy.id), false);
  const before = new Map(alerts(original).map(entry => [entry.id, entry.schedule.at]));

  await syncScheduledNotifications([edited, otherBirthday], reminder);
  const after = alerts(edited);
  assert.ok(after.length > 0);
  for (const entry of after) {
    const previous = before.get(entry.id);
    if (!previous) continue;
    const expected = new Date(previous);
    expected.setDate(expected.getDate() + 1);
    assert.deepEqual(entry.schedule.at, expected);
    before.delete(entry.id);
  }
  assert.deepEqual([...before.keys()], []);
  assert.ok(after.every(entry => entry.title.includes(edited.name) && entry.body === edited.note));
  assert.ok(after.every(entry => entry.schedule.at.getHours() === 8 && entry.schedule.at.getMinutes() === 45));

  await syncScheduledNotifications([otherBirthday], reminder);
  assert.deepEqual(alerts(edited), []);
  assert.ok(alerts(otherBirthday).length > 0);
  assert.equal(pending.get(task.id), task);

  allowed = false;
  await syncScheduledNotifications([edited], reminder);
  assert.deepEqual([...pending.values()], [task]);
  allowed = true;
  await syncScheduledNotifications([edited], reminder);
  assert.ok(alerts(edited).length > 0);

  await Promise.all([
    syncScheduledNotifications([edited], reminder),
    syncScheduledNotifications([], reminder),
  ]);
  assert.deepEqual([...pending.values()], [task]);
});

test('changing defaults updates only inherited birthdays', async () => {
  pending.clear();
  const today = toJalali(new Date());
  const base = { ...today, id: 'inherited', name: 'Inherited', reminderMode: 'default' };
  const custom = { ...base, id: 'custom', name: 'Custom', reminderMode: 'custom', reminder: { ...reminder, daysBefore: [0] } };
  const muted = { ...base, id: 'muted', name: 'Muted', reminderMode: 'off' };
  const legacy = { ...base, id: 'legacy', name: 'Legacy', reminderMode: undefined, reminder: { ...reminder } };
  const alerts = id => [...pending.values()].filter(entry => entry.extra?.birthdayId === id).map(entry => entry.schedule.at.getTime()).sort();
  await syncScheduledNotifications([base, custom, muted, legacy], reminder);
  const inheritedBefore = alerts('inherited');
  const customBefore = alerts('custom');
  const legacyBefore = alerts('legacy');
  assert.ok(inheritedBefore.length && customBefore.length && legacyBefore.length);
  assert.deepEqual(alerts('muted'), []);
  await syncScheduledNotifications([base, custom, muted, legacy], { ...reminder, hour: 12, daysBefore: [7] });
  assert.notDeepEqual(alerts('inherited'), inheritedBefore);
  assert.deepEqual(alerts('custom'), customBefore);
  assert.deepEqual(alerts('legacy'), legacyBefore);
  assert.deepEqual(alerts('muted'), []);
});
