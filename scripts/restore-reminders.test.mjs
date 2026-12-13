import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { build } from 'esbuild';

const values = new Map();
const pending = new Map();
let allowed, drop, schedules, failMarkerWrite;
globalThis.window = new EventTarget();
globalThis.localStorage = {
  getItem: key => values.get(key) ?? null,
  removeItem: key => values.delete(key),
  setItem(key, value) {
    if (failMarkerWrite && value.includes('"remindersPending":false')) throw new Error('quota');
    values.set(key, value);
  },
};
globalThis.restoreBridge = {
  checkPermissions: async () => ({ display: allowed ? 'granted' : 'denied' }),
  createChannel: async () => {},
  getPending: async () => ({ notifications: [...pending.values()] }),
  cancel: async ({ notifications }) => notifications.forEach(({ id }) => pending.delete(id)),
  schedule: async ({ notifications }) => {
    schedules++;
    for (const entry of notifications) {
      if (entry.extra.kind !== drop) pending.set(entry.id, entry);
    }
  },
};

const { outputFiles } = await build({
  stdin: {
    contents: `export * from './src/lib/backup.ts';
      export * from './src/lib/backupStorage.ts';
      export { tr, partialReminderRestore } from './src/lib/language.ts';`,
    resolveDir: process.cwd(),
  },
  bundle: true, format: 'esm', write: false,
  plugins: [{
    name: 'restore-bridge',
    setup(builder) {
      builder.onResolve({ filter: /^@capacitor\/(core|local-notifications)$/ }, ({ path }) => ({ path, namespace: 'native' }));
      builder.onLoad({ filter: /.*/, namespace: 'native' }, ({ path }) => ({
        contents: path === '@capacitor/core'
          ? "export const Capacitor = { getPlatform: () => 'android', isNativePlatform: () => true }, registerPlugin = () => ({});"
          : 'export const LocalNotifications = globalThis.restoreBridge;',
      }));
    },
  }],
});
const app = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
function backup() {
  const data = Object.fromEntries(app.backupKeys.map(key => [key, null]));
  data['birthday-reminders'] = JSON.stringify([{ id: 'b', name: 'Sara', year: 1370, month: 2, day: 8, reminderMode: 'default' }]);
  data['remember-people'] = JSON.stringify([{ id: 'p', name: 'Amir', phone: '', interval: 7, lastContact: new Date().toISOString() }]);
  return { format: 'birthday-reminder-backup', version: 1, createdAt: new Date().toISOString(), data };
}
beforeEach(() => {
  values.clear();
  pending.clear();
  allowed = true;
  drop = null;
  schedules = 0;
  failMarkerWrite = false;
});

test('partial restore feedback follows the selected language', () => {
  assert.match(app.tr(app.partialReminderRestore), /اطلاعات بازیابی شد/);
  values.set('birthday-reminder-language', 'en');
  assert.match(app.tr(app.partialReminderRestore), /Your data was restored, but some reminders could not be scheduled/);
});

test('denied restore commits data and retries once after permission returns', async () => {
  allowed = false;
  const source = backup();
  assert.equal(await app.restoreBackup(source), false);
  assert.deepEqual(app.captureData(), source.data);
  assert.equal(app.hasPendingReminderRestore(), true);
  assert.equal(schedules, 0);
  allowed = true;
  assert.deepEqual(await Promise.all([app.resumeReminderRestore(), app.resumeReminderRestore()]), [true, true]);
  assert.equal(app.hasPendingReminderRestore(), false);
  assert.equal(await app.resumeReminderRestore(), true);
  assert.equal(schedules, 1);
  assert.deepEqual(new Set([...pending.values()].map(item => item.extra.kind)), new Set(['birthday', 'contact']));
});

for (const kind of ['birthday', 'contact']) {
  test(`silent loss of ${kind} alerts leaves a recoverable partial restore`, async () => {
    drop = kind;
    assert.equal(await app.restoreBackup(backup()), false);
    assert.equal(app.hasPendingReminderRestore(), true);
    const retained = [...pending.keys()];
    assert.ok(retained.length > 0);
    drop = null;
    assert.equal(await app.resumeReminderRestore(), true);
    assert.ok(retained.every(id => pending.has(id)));
    assert.equal(app.hasPendingReminderRestore(), false);
  });
}

test('disabled birthdays without other reminders need no permission', async () => {
  const source = backup();
  source.data['remember-people'] = null;
  source.data['birthday-reminder-settings'] = JSON.stringify({ enabled: false });
  allowed = false;
  assert.equal(await app.restoreBackup(source), true);
  assert.equal(app.hasPendingReminderRestore(), false);
  assert.equal(schedules, 0);
});

test('marker persistence failures retry without scheduling duplicates', async () => {
  failMarkerWrite = true;
  assert.equal(await app.restoreBackup(backup()), false);
  assert.equal(app.hasPendingReminderRestore(), true);
  failMarkerWrite = false;
  assert.equal(await app.resumeReminderRestore(), true);
  assert.equal(schedules, 1);
});

test('a superseded recovery cannot clear the next backup’s pending state', async () => {
  app.replaceData(backup().data, true);
  const first = app.resumeReminderRestore();
  app.replaceData(backup().data, true);
  assert.equal(await first, false);
  assert.equal(app.hasPendingReminderRestore(), true);
  assert.equal(await app.resumeReminderRestore(), true);
});

test('startup writes for unrelated preferences do not invalidate a restore', async () => {
  app.replaceData(backup().data, true);
  const attempt = app.resumeReminderRestore();
  app.writeData('birthday-reminder-navigation-order', '["birthdays","today"]');
  app.writeData('extra-notes', '[]');
  assert.equal(await attempt, true);
  assert.equal(app.hasPendingReminderRestore(), false);
  assert.equal(app.readData('birthday-reminder-navigation-order'), '["birthdays","today"]');
});
