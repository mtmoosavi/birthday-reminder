import { useSyncExternalStore } from 'react';

export type WeatherCity = { id: number; name: string; region: string; latitude: number; longitude: number };
export type CurrentWeather = { temperature: number; code: number; isDay: boolean; time: number };
type SavedWeather = { city: WeatherCity; current?: CurrentWeather };

const storageKey = 'birthday-reminder-weather';
const visibilityKey = 'birthday-reminder-weather-visibility';
const apiKey = import.meta.env.VITE_WEATHER_API_KEY || '';
const apiBase = 'https://api.weatherapi.com/v1/';
export const weatherEnabled = !!apiKey;
export { weatherRefreshMs } from './weatherThrottle';
export const weatherMaxAgeMs = 24 * 60 * 60_000;

function isCity(city: WeatherCity | undefined): city is WeatherCity {
  return !!city && Number.isInteger(city.id) && typeof city.name === 'string' && !!city.name.trim()
    && typeof city.region === 'string' && Number.isFinite(city.latitude) && Math.abs(city.latitude) <= 90
    && Number.isFinite(city.longitude) && Math.abs(city.longitude) <= 180;
}

function isCurrent(weather: CurrentWeather | undefined): weather is CurrentWeather {
  return !!weather && Number.isFinite(weather.temperature) && Number.isInteger(weather.code)
    && typeof weather.isDay === 'boolean' && Number.isFinite(weather.time) && weather.time > 0;
}

function loadWeather(): SavedWeather | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    return isCity(saved?.city) ? { city: saved.city, current: isCurrent(saved.current) ? saved.current : undefined } : null;
  } catch { return null; }
}

function loadShowWeatherOnToday() {
  try { return localStorage.getItem(visibilityKey) !== 'hidden'; } catch { return true; }
}

let preferences = { showOnToday: loadShowWeatherOnToday(), saved: loadWeather() };
const listeners = new Set<() => void>();

export function subscribeToWeather(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getWeatherPreferences() { return preferences; }

export function useWeatherPreferences() {
  return useSyncExternalStore(subscribeToWeather, getWeatherPreferences);
}

function saveWeather(saved: SavedWeather | null) {
  preferences = { ...preferences, saved };
  try {
    if (saved) localStorage.setItem(storageKey, JSON.stringify(saved));
    else localStorage.removeItem(storageKey);
  } catch {}
  listeners.forEach(listener => listener());
}

export function chooseWeatherCity(city: WeatherCity | null) {
  if (city?.id === preferences.saved?.city.id) return;
  saveWeather(city ? { city } : null);
}

export function saveCurrentWeather(city: WeatherCity, current: CurrentWeather) {
  if (preferences.showOnToday && preferences.saved?.city === city) saveWeather({ city, current });
}

export function setShowWeatherOnToday(showOnToday: boolean) {
  preferences = { ...preferences, showOnToday };
  try { localStorage.setItem(visibilityKey, showOnToday ? 'shown' : 'hidden'); } catch {}
  listeners.forEach(listener => listener());
}

async function request<T>(endpoint: string, params: Record<string, string>, signal: AbortSignal): Promise<T> {
  const url = new URL(endpoint, window.location.origin);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal.aborted) cancel();
  signal.addEventListener('abort', cancel, { once: true });
  const timeout = window.setTimeout(cancel, 15_000);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error(`Weather request failed (${response.status})`);
    return await response.json();
  } finally {
    window.clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
  }
}

export async function searchWeatherCities(name: string, language: string, signal: AbortSignal) {
  void language;
  const data = await request<Array<{ id: number; name: string; lat: number; lon: number; region?: string; country?: string }>>(`${apiBase}search.json`, { key: apiKey, q: name.trim() }, signal);
  if (!Array.isArray(data)) throw new Error('Invalid city search response');
  const cities = data.flatMap(result => {
    if (!result) return [];
    const { id, name, lat, lon, region, country } = result;
    const city = { id, name, latitude: lat, longitude: lon, region: [region, country].filter(part => typeof part === 'string' && part && part !== name).join(' · ') };
    return isCity(city) ? [city] : [];
  });
  return cities.filter((city, index) => cities.findIndex(other => other.name === city.name && other.region === city.region) === index);
}

export async function fetchCurrentWeather(city: WeatherCity, signal: AbortSignal) {
  const { current } = await request<{ current?: { temp_c: number; condition?: { code: number }; is_day: number; last_updated_epoch: number } }>(`${apiBase}current.json`, {
    key: apiKey, q: `${city.latitude.toFixed(2)},${city.longitude.toFixed(2)}`, aqi: 'no',
  }, signal);
  if (current && (current.is_day === 0 || current.is_day === 1)) {
    const code = weatherApiCode(current.condition?.code);
    const weather = { temperature: current.temp_c, code, isDay: current.is_day === 1, time: current.last_updated_epoch * 1000 };
    if (isCurrent(weather)) return weather;
  }
  throw new Error('Invalid current weather');
}

function weatherApiCode(code: number | undefined) {
  if (code === 1000) return 0;
  if (code === 1003) return 2;
  if (code === 1006 || code === 1009) return 3;
  if ([1030, 1135, 1147].includes(code ?? -1)) return 45;
  if ([1063, 1150, 1153, 1168, 1171].includes(code ?? -1)) return 53;
  if ([1066, 1069, 1072, 1114, 1117, 1198, 1201, 1204, 1207, 1210, 1213, 1216, 1219, 1222, 1225, 1237, 1249, 1252, 1255, 1258, 1261, 1264].includes(code ?? -1)) return 73;
  if ([1087, 1273, 1276, 1279, 1282].includes(code ?? -1)) return 95;
  if ([1180, 1183, 1186, 1189, 1192, 1195, 1240, 1243, 1246].includes(code ?? -1)) return 63;
  return -1;
}

export function weatherCondition(code: number) {
  if (code === 0) return 'clear';
  if (code === 1 || code === 2) return 'partlyCloudy';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ([51, 53, 55, 56, 57].includes(code)) return 'drizzle';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([95, 96, 99].includes(code)) return 'thunderstorm';
  return 'unknown';
}
