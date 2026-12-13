import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    contents: `
      export * from './src/lib/backupStorage.ts';
      export * from './src/lib/birthdayStorage.ts';
      export * from './src/lib/settings.ts';
    `,
    resolveDir: process.cwd(),
  },
  bundle: true, format: 'esm', write: false,
});
const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
const storage = await import(moduleUrl);
let launches = 0;
const relaunch = () => import(`${moduleUrl}#launch-${++launches}`);

const birthdayKey = 'birthday-reminders';
const settingsKey = 'birthday-reminder-settings';
const defaults = { enabled: true, daysBefore: [7, 0], hour: 9, minute: 0 };
const newDefaults = { ...defaults, hour: 13 };
const original = { id: 'mina', name: 'مینا', year: 1370, month: 6, day: 4, reminderMode: 'default' };
const newBirthday = { ...original, id: 'sara', name: 'Sara' };
const edited = { ...original, name: 'Mina', note: 'flowers' };
const reminderChanged = { ...edited, reminderMode: 'custom', reminder: newDefaults };

function mockStorage(entries = []) {
  const values = new Map(entries);
  let blockedKey = () => false;
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => {
      if (blockedKey(key)) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      values.set(key, value);
    },
    removeItem: key => values.delete(key),
  };
  globalThis.window = new EventTarget();
  return { blockWrites: (predicate = () => true) => { blockedKey = predicate; } };
}

for (const restored of [false, true]) {
  const label = restored ? 'a restored data generation' : 'legacy storage keys';
  test(`birthday mutations and defaults require durable writes with ${label}`, async () => {
    const notes = JSON.stringify([{ id: 'note', text: 'Keep this note' }]);
    const entries = [[birthdayKey, JSON.stringify([original])], [settingsKey, JSON.stringify(defaults)], ['extra-notes', notes]];
    const { blockWrites } = mockStorage(entries);
    if (restored) storage.replaceData(storage.captureData(), true);

    let notifications = 0;
    window.addEventListener(storage.dataChanged, () => { notifications++; });
    blockWrites();
    const operations = [
      birthdays => [...birthdays, newBirthday],
      birthdays => birthdays.map(item => item.id === original.id ? edited : item),
      birthdays => birthdays.map(item => item.id === original.id ? reminderChanged : item),
      birthdays => birthdays.filter(item => item.id !== original.id),
      () => [],
    ];
    for (const operation of operations) {
      assert.equal(storage.updateStoredBirthdays(defaults, operation), null);
    }
    assert.equal(storage.saveSettings(newDefaults), false);
    assert.equal(notifications, 0);

    const afterFailure = await relaunch();
    assert.deepEqual(afterFailure.loadSettings(), defaults);
    assert.deepEqual(afterFailure.loadBirthdays(defaults), [original]);

    blockWrites(() => false);
    const expected = [
      [original, newBirthday],
      [edited, newBirthday],
      [reminderChanged, newBirthday],
      [newBirthday],
      [],
    ];
    for (const [index, operation] of operations.entries()) {
      assert.deepEqual(storage.updateStoredBirthdays(defaults, operation), expected[index]);
      const afterSuccess = await relaunch();
      assert.deepEqual(afterSuccess.loadBirthdays(defaults), expected[index]);
    }
    assert.equal(storage.saveSettings(newDefaults), true);
    const afterDefaults = await relaunch();
    assert.deepEqual(afterDefaults.loadSettings(), newDefaults);
    assert.equal(afterDefaults.hasPendingReminderRestore(), restored);
    assert.equal(afterDefaults.readData('extra-notes'), notes);
    assert.equal(notifications, 6);
  });
}

test('changing defaults durably freezes legacy schedules before committing the new defaults', async () => {
  const legacy = { ...original, reminderMode: undefined };
  const explicit = { ...legacy, id: 'explicit', reminder: { ...defaults, enabled: false } };
  const { blockWrites } = mockStorage([[birthdayKey, JSON.stringify([legacy, explicit, newBirthday])], [settingsKey, JSON.stringify(defaults)]]);
  const frozen = [
    { ...legacy, reminderMode: 'custom', reminder: defaults },
    { ...explicit, reminderMode: 'off' },
    newBirthday,
  ];

  blockWrites(key => key === birthdayKey);
  assert.equal(storage.saveSettings(newDefaults), false);
  assert.deepEqual(storage.loadSettings(), defaults);
  assert.equal(JSON.parse(storage.readData(birthdayKey))[0].reminderMode, undefined);
  assert.deepEqual(storage.loadBirthdays(defaults), frozen);

  blockWrites(key => key === settingsKey);
  assert.equal(storage.saveSettings(newDefaults), false);
  const afterFailure = await relaunch();
  assert.deepEqual(afterFailure.loadSettings(), defaults);
  assert.deepEqual(JSON.parse(afterFailure.readData(birthdayKey)), frozen);

  blockWrites(() => false);
  assert.equal(storage.saveSettings(newDefaults), true);
  const afterSuccess = await relaunch();
  assert.deepEqual(afterSuccess.loadSettings(), newDefaults);
  assert.deepEqual(afterSuccess.loadBirthdays(newDefaults), frozen);
});

test('a birthday save preserves unrecognized records and refuses to overwrite unreadable storage', () => {
  const unrecognized = { title: 'Incomplete birthday', id: 'incomplete' };
  mockStorage([[birthdayKey, JSON.stringify([original, unrecognized])]]);
  assert.deepEqual(storage.updateStoredBirthdays(defaults, () => [edited]), [edited]);
  assert.deepEqual(JSON.parse(storage.readData(birthdayKey)), [edited, unrecognized]);

  const invalid = '{"unexpected":';
  mockStorage([[birthdayKey, invalid]]);
  assert.equal(storage.updateStoredBirthdays(defaults, () => [newBirthday]), null);
  assert.equal(storage.readData(birthdayKey), invalid);
});
