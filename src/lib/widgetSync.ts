import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { dataChanged, readData, type BackupKey } from './backupStorage';
import { digits, getLanguage } from './language';
import { birthdayOccurrence, toJalali } from './jalali';
import { localDay } from './habits';
import { getWeatherPreferences, subscribeToWeather, weatherCondition, weatherEnabled, weatherMaxAgeMs } from './weather';
import { widget, widgetAccessChanged } from './widgetBridge';
import { getWidgetAccess, loadWidgetPages, widgetPagesChanged } from './widgetSettings';

const weatherIcons = { clear: '☀', partlyCloudy: '⛅', cloudy: '☁', fog: '🌫', drizzle: '🌦', rain: '🌧', snow: '❄', thunderstorm: '⛈', unknown: '🌡' };

function array(key: BackupKey): Record<string, unknown>[] {
  try { const value: unknown = JSON.parse(readData(key) || '[]'); return Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []; } catch { return []; }
}

function title(value: unknown) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 100) : '';
}

function summary(titles: string[]) {
  const names = titles.filter(Boolean);
  return { first: names[0] || '', count: names.length };
}

async function snapshot() {
  const access = await getWidgetAccess();
  const pages = access.enabled ? loadWidgetPages() : [];
  const birthdays = array('birthday-reminders').flatMap(({ name, year, month, day }) =>
    typeof name === 'string' && typeof year === 'number' && typeof month === 'number' && typeof day === 'number'
      ? [{ name: title(name), year, month, day }] : []);
  const dates: Record<string, string[]> = {};
  const byYear = new Map<number, Record<string, string[]>>();
  const now = new Date();
  const today = localDay(now);
  for (let offset = 0; offset < 400; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
    const key = localDay(date);
    const { year, month, day } = toJalali(date);
    let occurrences = byYear.get(year);
    if (!occurrences) {
      occurrences = {};
      for (const birthday of birthdays) {
        const occurrence = birthdayOccurrence(birthday, year);
        if (occurrence) {
          (occurrences[`${occurrence.month}-${occurrence.day}`] ??= []).push(birthday.name);
        }
      }
      byYear.set(year, occurrences);
    }
    dates[key] = occurrences[`${month}-${day}`] ?? [];
  }
  const events = array('calendar-events').filter(item => typeof item.date === 'string' && item.date >= today)
    .map(item => ({ title: title(item.title), date: item.date }));
  const extras = {
    tasks: pages.includes('tasks') ? summary(array('extra-tasks').filter(item => item.done === false).map(item => title(item.title))) : undefined,
    lists: pages.includes('lists') ? summary(array('extra-lists').filter(item =>
      Array.isArray(item.items) && item.items.some(entry => entry?.done === false)).map(item => title(item.title))) : undefined,
    notes: pages.includes('notes') ? summary(array('extra-notes').map(item => title(item.title))) : undefined,
    habits: pages.includes('habits') ? array('extra-habits').flatMap(item => {
      const name = title(item.title);
      if (!name || typeof item.target !== 'number' || !Number.isFinite(item.target) || item.target <= 0) return [];
      const counts = item.counts && typeof item.counts === 'object' ? Object.fromEntries(Object.entries(item.counts)
        .filter(([day, count]) => day >= today && typeof count === 'number' && Number.isFinite(count))) : {};
      return [{ title: name, startDate: typeof item.startDate === 'string' ? item.startDate : '', target: item.target, counts }];
    }) : undefined,
  };
  const preference = getWeatherPreferences();
  const current = weatherEnabled && preference.showOnToday ? preference.saved?.current : undefined;
  const weather = current && preference.saved && current.time <= now.getTime() && now.getTime() - current.time < weatherMaxAgeMs
    ? { time: current.time, compact: `${!current.isDay && weatherCondition(current.code) === 'clear' ? '☾' : weatherIcons[weatherCondition(current.code)]} ${digits(Math.round(current.temperature))}°C`, label: `${!current.isDay && weatherCondition(current.code) === 'clear' ? '☾' : weatherIcons[weatherCondition(current.code)]} ${digits(Math.round(current.temperature))}°C · ${title(preference.saved.city.name)}` } : undefined;
  return JSON.stringify({ language: getLanguage(), dates, events, weather, extras, codeUntil: access.codeUntil });
}

export function startWidgetSync() {
  if (Capacitor.getPlatform() !== 'android') return;
  let queue = Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const sync = () => { clearTimeout(timer); timer = setTimeout(() => { queue = queue.then(async () => widget.sync({ data: await snapshot() })).catch(() => {}); }, 100); };
  window.addEventListener(dataChanged, sync);
  window.addEventListener(widgetAccessChanged, sync);
  window.addEventListener(widgetPagesChanged, sync);
  window.addEventListener('birthday-reminder-language-changed', sync);
  subscribeToWeather(sync);
  void App.addListener('appStateChange', state => { if (state.isActive) sync(); });
  sync();
}
