import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { contents: "export * from './src/lib/theme.ts'; export * from './src/lib/backupStorage.ts'; export { parseBackup } from './src/lib/backup.ts'; export { packDriveData, unpackDriveData } from './src/lib/driveBackup.ts';", resolveDir: process.cwd() },
  bundle: true, format: 'esm', write: false,
});
const app = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const values = new Map();
globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
globalThis.window = new EventTarget();

test('themes survive reload and both backup formats, including legacy IDs', async () => {
  for (const theme of app.themes) {
    app.saveTheme(theme.id);
    assert.equal(app.loadTheme(), theme.id);
    const data = app.captureData();
    const backup = { format: 'birthday-reminder-backup', version: 1, createdAt: new Date().toISOString(), data };
    assert.equal(app.parseBackup(JSON.stringify(backup)).data['birthday-reminder-theme'], theme.id);
    const { manifest } = app.packDriveData(data);
    const restored = await app.unpackDriveData({ ...manifest, version: 1, createdAt: 1, source: 'local', generation: 'test' }, async () => '');
    app.saveTheme('light');
    app.replaceData(restored);
    assert.equal(app.loadTheme(), theme.id);
  }
  assert.throws(() => app.parseBackup(JSON.stringify({ format: 'birthday-reminder-backup', version: 1, createdAt: new Date().toISOString(), data: { ...app.captureData(), 'birthday-reminder-theme': 'unknown' } })));
});

test('new theme accent backgrounds and readable text meet contrast targets', async () => {
  const css = await readFile('src/index.css', 'utf8');
  const luminance = rgb => rgb.map(value => { const channel = value / 255; return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4; }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = (first, second) => { const values = [luminance(first), luminance(second)].sort((a, b) => b - a); return (values[0] + 0.05) / (values[1] + 0.05); };
  for (const id of ['garden', 'twilight', 'kashikari']) {
    const block = css.match(new RegExp(`\\[data-theme='${id}'\\]\\s*\\{([^}]+)\\}`))[1];
    for (const name of ['rose', 'orange']) {
      const rgb = block.match(new RegExp(`--${name}-500:\\s*([\\d ]+);`))[1].trim().split(/\s+/).map(Number);
      assert.ok(contrast(rgb, [255, 255, 255]) >= 4.5, `${id} ${name} with white`);
    }
  }
  assert.ok(contrast([30, 41, 59], [255, 255, 255]) >= 4.5);
  assert.ok(contrast([241, 245, 249], [15, 23, 42]) >= 4.5);
});
