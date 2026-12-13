import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const data = new Map();
const isoDate = date => date.toISOString().replace(/\.\d{3}Z$/, 'Z');
globalThis.localStorage = {
  getItem: key => data.get(key) ?? null,
  setItem: (key, value) => data.set(key, value),
};

async function fixture(platform) {
  const pending = new Map();
  const state = { permission: 'granted', writes: 0, requests: 0, cancelDelay: 0, accept: () => true, formatAt: isoDate };
  globalThis.reminderSchedulingBridge = {
    ...globalThis.reminderSchedulingBridge,
    [platform]: {
      checkPermissions: async () => ({ display: state.permission }),
      requestPermissions: async () => {
        state.requests++;
        state.permission = 'granted';
        return { display: state.permission };
      },
      createChannel: async () => {},
      getPending: async () => ({ notifications: [...pending.values()] }),
      cancel: async ({ notifications }) => {
        const remove = () => {
          for (const { id } of notifications) pending.delete(id);
        };
        if (state.cancelDelay) setTimeout(remove, state.cancelDelay);
        else remove();
      },
      schedule: async ({ notifications }) => {
        state.writes++;
        for (const item of notifications) {
          if (!state.accept(item)) continue;
          assert.ok(!pending.has(item.id), 'a scheduled identifier must not overwrite another alarm');
          assert.ok(platform !== 'ios' || pending.size < 64, 'the app must stay within the shared iOS limit');
          const schedule = { ...item.schedule };
          if (schedule.at) schedule.at = state.formatAt(schedule.at);
          pending.set(item.id, { ...item, schedule });
        }
        return { notifications: notifications.map(({ id }) => ({ id })) };
      },
    },
  };
  const { outputFiles } = await build({
    stdin: {
      contents: [
        "export * from './src/lib/reminderSync.ts'",
        "export * from './src/lib/notifications.ts'",
        "export * from './src/lib/people.ts'",
        "export * from './src/lib/calendar.ts'",
        "export * from './src/lib/jalali.ts'",
      ].join('\n'),
      resolveDir: process.cwd(),
    },
    bundle: true, format: 'esm', write: false,
    plugins: [{
      name: 'test-notification-bridge',
      setup(builder) {
        builder.onResolve({ filter: /^@capacitor\/(core|local-notifications)$/ }, ({ path }) => ({ path, namespace: 'reminder-test' }));
        builder.onLoad({ filter: /.*/, namespace: 'reminder-test' }, ({ path }) => ({
          contents: path === '@capacitor/core'
            ? `export const Capacitor = { getPlatform: () => '${platform}', isNativePlatform: () => true }; export const registerPlugin = () => ({});`
            : `export const LocalNotifications = globalThis.reminderSchedulingBridge.${platform};`,
        }));
      },
    }],
  });
  const api = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  return { ...api, pending, state };
}

const ios = await fixture('ios');
const android = await fixture('android');
const settings = { enabled: true, daysBefore: [7, 0], hour: 9, minute: 0 };
const save = (key, entries) => data.set(key, JSON.stringify(entries));
const localDate = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value => String(value).padStart(2, '0')).join('-');
const localTime = date => [date.getHours(), date.getMinutes()].map(value => String(value).padStart(2, '0')).join(':');

function makeData(api) {
  const now = Date.now();
  const tomorrow = new Date(now + 86_400_000);
  const birthdayDate = api.toJalali(new Date(now + 45 * 86_400_000));
  const people = [{ id: 'contact', name: 'Sara', phone: '', interval: 1, lastContact: new Date(now - 2 * 86_400_000).toISOString() }];
  const calendar = [{ id: 'calendar', title: 'Meet Sara', notificationId: 20, reminder: true, date: localDate(tomorrow), time: localTime(tomorrow) }];
  const notes = [{ id: 'note', title: 'Take the list', text: '', notificationId: 20, reminder: tomorrow.toISOString(), reminderRepeat: 'weekly' }];
  const habits = [{ id: 'habit', title: 'Water', notificationId: 21, target: 1, reminder: '09:00', counts: {} }];
  const birthdays = Array.from({ length: 20 }, (_, index) => ({ ...birthdayDate, id: `birthday-${index}`, name: `Birthday ${index}`, reminderMode: 'default' }));
  return { birthdays, people, calendar, notes, habits };
}

function reset(api) {
  data.clear();
  api.pending.clear();
  Object.assign(api.state, { permission: 'granted', writes: 0, requests: 0, cancelDelay: 0, accept: () => true, formatAt: isoDate });
}

test('iOS edits plan one shared queue and keep unrelated notifications through ID collisions', async () => {
  reset(ios);
  const { birthdays, calendar, people, notes, habits } = makeData(ios);
  const unrelated = { id: 20, extra: { kind: 'unrelated' } };
  ios.pending.set(unrelated.id, unrelated);
  ios.pending.set(22, { id: 22, extra: { birthdayId: 'legacy' } });
  save('birthday-reminders', birthdays);
  save('birthday-reminder-settings', settings);
  assert.deepEqual(await ios.syncScheduledNotifications(birthdays, settings), {
    status: 'ok', expected: birthdays.length * ios.birthdayReminderTimes(birthdays[0], settings, new Date()).length,
    selected: 63, scheduled: 63,
  });
  assert.ok(!ios.pending.has(22));
  const distantBirthdayIds = [...ios.pending.values()].filter(item => item.extra?.kind === 'birthday' &&
    Date.parse(item.schedule.at) > Date.now() + 365 * 86_400_000).map(({ id }) => id);
  assert.ok(distantBirthdayIds.length > 0);

  save('remember-people', people);
  save('calendar-events', calendar);
  save('extra-notes', notes);
  save('extra-habits', habits);
  ios.state.cancelDelay = 5;
  assert.equal(await ios.syncCalendarReminders(calendar), null);
  assert.equal(ios.pending.size, 64);
  assert.equal(ios.pending.get(unrelated.id), unrelated);
  assert.ok(distantBirthdayIds.some(id => !ios.pending.has(id)));
  for (const kind of ['birthday', 'contact', 'habit', 'note', 'calendar']) {
    assert.ok([...ios.pending.values()].some(item => item.extra?.kind === kind), kind);
  }
  assert.equal([...ios.pending.values()].filter(item => item.extra?.kind === 'birthday').length, 52);

  const writes = ios.state.writes;
  await Promise.all([ios.syncAllReminders(), ios.syncPeopleNotifications(people), ios.syncAllReminders()]);
  assert.equal(ios.state.writes, writes, 'unchanged pending alarms must not be rescheduled');
});

test('unreadable birthday storage leaves existing native alarms in place', async () => {
  reset(android);
  const { birthdays } = makeData(android);
  save('birthday-reminders', birthdays);
  const initial = await android.syncAllReminders();
  assert.ok(initial.birthday.scheduled > 0);
  const ids = [...android.pending.keys()];
  data.set('birthday-reminders', '{');
  const result = await android.syncAllReminders();
  assert.equal(result.birthday.status, 'failed');
  assert.deepEqual([...android.pending.keys()], ids);
});

test('unreadable contact, habit, calendar and note data leave their native alarms in place', async () => {
  reset(android);
  const { people, habits, calendar, notes } = makeData(android);
  save('remember-people', people);
  save('extra-habits', habits);
  save('calendar-events', calendar);
  save('extra-notes', notes);
  const initial = await android.syncAllReminders();
  const pending = [...android.pending.values()];
  data.set('remember-people', '{');
  data.set('extra-habits', '');
  data.set('calendar-events', '{}');
  data.set('extra-notes', '{');

  const result = await android.syncAllReminders();
  for (const kind of ['contact', 'habit', 'calendar', 'note']) {
    assert.ok(initial[kind].scheduled > 0);
    assert.equal(result[kind].status, 'failed');
  }
  assert.deepEqual([...android.pending.values()], pending);
  assert.equal(android.state.writes, 1);
});

test('Android confirms and preserves one-shot alarms with Java-formatted local timestamps', async () => {
  reset(android);
  android.state.formatAt = at => `${at.toDateString().slice(0, -5)} ${at.toTimeString().slice(0, 8)} IRST ${at.getFullYear()}`;
  const { calendar } = makeData(android);
  save('calendar-events', calendar);

  const initial = await android.syncAllReminders();
  assert.deepEqual(initial.calendar, { status: 'ok', expected: 1, selected: 1, scheduled: 1 });
  const [pending] = android.pending.values();
  assert.ok(Number.isNaN(Date.parse(pending.schedule.at)));
  assert.deepEqual(await android.syncAllReminders(), initial);
  assert.equal(android.state.writes, 1);

  // If the native timestamp changes, the original timestamp alone cannot confirm the alarm.
  const extraHour = new Date(pending.extra.reminderAt + 3_600_000);
  pending.schedule.at = android.state.formatAt(extraHour);
  assert.deepEqual(await android.syncAllReminders(), initial);
  assert.equal(android.state.writes, 2);
});

test('a wholly displaced record is capacity while a bridge shortfall is failure', async () => {
  reset(ios);
  const { birthdays, people } = makeData(ios);
  for (let id = 1; id <= 63; id++) ios.pending.set(id, { id });
  save('birthday-reminders', birthdays);
  save('remember-people', people);

  const filled = await ios.syncAllReminders();
  assert.equal(filled.birthday.status, 'capacity');
  assert.equal(filled.birthday.selected, 0);
  assert.deepEqual(filled.contact, { status: 'ok', expected: 8, selected: 1, scheduled: 1 });

  ios.pending.delete(1);
  ios.state.accept = () => false;
  const partialContact = await ios.syncPeopleNotifications(people);
  assert.deepEqual(partialContact, { status: 'failed', expected: 8, selected: 2, scheduled: 1 });
});

test('denied permission is reported for both families and recovery has one native write on Android', async () => {
  reset(android);
  const { birthdays, people } = makeData(android);
  save('birthday-reminders', birthdays);
  save('remember-people', people);
  android.state.permission = 'denied';
  const [birthdaysDenied, peopleDenied] = await Promise.all([
    android.syncScheduledNotifications(birthdays, settings), android.syncPeopleNotifications(people),
  ]);
  for (const result of [birthdaysDenied, peopleDenied]) {
    assert.equal(result.status, 'permission');
    assert.ok(result.expected > 0);
    assert.equal(result.scheduled, 0);
  }
  assert.equal(android.state.writes, 0);

  const [restored, refreshed] = await Promise.all([android.syncAllReminders(true), android.syncAllReminders()]);
  assert.equal(restored.birthday.status, 'ok');
  assert.equal(restored.contact.status, 'ok');
  assert.deepEqual(restored, refreshed);
  assert.equal(android.state.requests, 1);
  assert.equal(android.state.writes, 1);
});
