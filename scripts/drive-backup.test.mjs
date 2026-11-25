import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    contents: "export * from './src/lib/driveBackup.ts'; export * from './src/lib/backupStorage.ts'; export {parseBackup} from './src/lib/backup.ts';",
    resolveDir: process.cwd(),
  },
  bundle: true, format: 'esm', write: false,
});
const backup = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const empty = () => Object.fromEntries(backup.backupKeys.map(key => [key, null]));
const withPhoto = () => ({
  ...empty(),
  'extra-notes': JSON.stringify([{ id: 'n', title: 'note', text: '', attachments: [
    { id: 'a', kind: 'image', data: 'data:image/png;base64,AQIDBA==' },
    { id: 'b', kind: 'audio', data: 'data:audio/webm;codecs=opus;base64,AAEC' },
  ] }]),
});
const v1 = manifest => ({ ...manifest, version: 1, createdAt: 1, source: 'local', generation: 'first' });

test('Drive format separates binary entries and restores their original order and MIME types', async () => {
  const input = withPhoto();
  const { manifest, media } = backup.packDriveData(input);
  assert.deepEqual(manifest.lengths, [4, 3]);
  assert.equal(manifest.count, 1);
  assert.ok(!manifest.data['extra-notes'].includes('base64'));
  const recovered = await backup.unpackDriveData(v1(manifest), async () => media.shift());
  assert.deepEqual(recovered, input);
});

test('missing entries, embedded media, invalid order and unsupported versions are rejected', async () => {
  const { manifest } = backup.packDriveData(withPhoto());
  await assert.rejects(backup.unpackDriveData(v1({ ...manifest, lengths: [4] }), async () => 'AQIDBA=='));
  await assert.rejects(backup.unpackDriveData(v1({ ...manifest, lengths: [5, 3] }), async () => 'AQIDBA=='));
  await assert.rejects(backup.unpackDriveData({ ...v1(manifest), version: 2 }, async () => 'AQIDBA=='));
  await assert.rejects(backup.unpackDriveData(v1({ ...manifest, data: withPhoto() }), async () => 'AQIDBA=='));
  const notes = JSON.parse(manifest.data['extra-notes']);
  notes[0].attachments.reverse();
  let read = false;
  await assert.rejects(backup.unpackDriveData(v1({
    ...manifest, data: { ...manifest.data, 'extra-notes': JSON.stringify(notes) },
  }), async () => { read = true; return ''; }));
  assert.equal(read, false);
});

test('atomic replacement preserves old data on quota error and keeps unrelated entitlements', () => {
  const values = new Map([['extra-notes', withPhoto()['extra-notes']], ['access-codes', 'do-not-touch']]);
  let quotaFailure = true;
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => {
      if (quotaFailure) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      values.set(key, value);
    },
    removeItem: key => values.delete(key),
  };
  globalThis.window = new EventTarget();
  assert.throws(() => backup.replaceData(empty()), { name: 'QuotaExceededError' });
  assert.equal(backup.readData('extra-notes'), withPhoto()['extra-notes']);
  quotaFailure = false;
  backup.replaceData(empty());
  assert.equal(backup.readData('extra-notes'), null);
  assert.equal(values.get('access-codes'), 'do-not-touch');
  backup.writeData('extra-notes', withPhoto()['extra-notes']);
  assert.deepEqual(backup.captureData(), withPhoto());
});

test('legacy JSON remains versioned and retains its original import ceiling', () => {
  const content = { format: 'birthday-reminder-backup', version: 1, createdAt: '2026-11-25T01:00:00Z', data: withPhoto() };
  assert.deepEqual(backup.parseBackup(JSON.stringify(content)), content);
  assert.throws(() => backup.parseBackup(JSON.stringify({ ...content, ignored: 'a'.repeat(16 * 1024 * 1024) })), /invalid_backup/);
});
