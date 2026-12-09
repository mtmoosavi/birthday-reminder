import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: ['src/lib/weather.ts'], bundle: true, format: 'esm', write: false,
  define: { 'import.meta.env': JSON.stringify({ VITE_WEATHER_API_KEY: 'test-key' }) },
});
globalThis.window = { location: { origin: 'http://localhost' }, setTimeout, clearTimeout };
globalThis.localStorage = { getItem: () => null };
const weather = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

test('WeatherAPI city search and current conditions use the expected data', async () => {
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(new URL(url));
    return { ok: true, json: async () => calls.length === 1
      ? [{ id: 123, name: 'Tehran', region: 'Tehran', country: 'Iran', lat: 35.69, lon: 51.42 }]
      : { current: { temp_c: 20.5, is_day: 1, condition: { code: 1183 }, last_updated_epoch: 1700000000 } } };
  };
  const [city] = await weather.searchWeatherCities('Tehran', 'en', new AbortController().signal);
  assert.deepEqual(city, { id: 123, name: 'Tehran', region: 'Iran', latitude: 35.69, longitude: 51.42 });
  assert.deepEqual(await weather.fetchCurrentWeather(city, new AbortController().signal), { temperature: 20.5, code: 63, isDay: true, time: 1700000000000 });
  assert.equal(calls[0].pathname, '/v1/search.json');
  assert.equal(calls[1].searchParams.get('q'), '35.69,51.42');
});

test('invalid WeatherAPI responses fail instead of displaying bad data', async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ current: { temp_c: null, is_day: 1, last_updated_epoch: 1700000000 } }) });
  await assert.rejects(weather.fetchCurrentWeather({ latitude: 35, longitude: 51 }, new AbortController().signal), /Invalid current weather/);
});
