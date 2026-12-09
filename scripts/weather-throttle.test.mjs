import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

test('weather requests remain six hours apart after a restart', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  const { outputFiles } = await build({ entryPoints: ['src/lib/weatherThrottle.ts'], bundle: true, format: 'esm', write: false });
  const source = Buffer.from(outputFiles[0].contents).toString('base64');
  const first = await import(`data:text/javascript;base64,${source}#first`);
  const start = 1_000_000_000;
  assert.equal(first.claimWeatherRequest(start), true);
  assert.equal(first.claimWeatherRequest(start + first.weatherRefreshMs - 1), false);
  const restarted = await import(`data:text/javascript;base64,${source}#restart`);
  assert.equal(restarted.claimWeatherRequest(start + first.weatherRefreshMs - 1), false);
  assert.equal(restarted.claimWeatherRequest(start + first.weatherRefreshMs), true);
});
