import { readData, writeData } from './backupStorage';
import { localDay, parseLocalDay, shiftLocalDay } from './trackingDates';

export const prayers = ['صبح', 'ظهر', 'عصر', 'مغرب', 'عشا'] as const;
export type Prayer = typeof prayers[number];
export type PrayerStatus = 'done' | 'paid';
export interface PrayerData {
  start: string;
  days: Record<string, Partial<Record<Prayer, PrayerStatus>>>;
  makeupDates?: Record<string, Partial<Record<Prayer, string>>>;
}
export const prayerKey = 'prayer-tracker';

export function readPrayerData(today = localDay()): PrayerData {
  const stored = readData(prayerKey);
  if (stored == null) return { start: today, days: {} };
  const data = JSON.parse(stored);
  if (!data || !parseLocalDay(data.start) || !data.days || typeof data.days !== 'object' || Array.isArray(data.days)) {
    throw new Error('Invalid stored prayer history');
  }
  return data;
}

export function loadPrayerData(today = localDay()): PrayerData {
  try { return readPrayerData(today); } catch { return { start: today, days: {} }; }
}

export function prayerCounts(data: PrayerData, date: string) {
  const done = prayers.filter(prayer => data.days[date]?.[prayer] === 'done').length;
  const paid = prayers.filter(prayer => data.days[date]?.[prayer] === 'paid').length;
  return { done, paid };
}

export function missedPrayers(data: PrayerData, today: string) {
  const result = Object.fromEntries(prayers.map(prayer => [prayer, { count: 0, oldest: '' }])) as Record<Prayer, { count: number; oldest: string }>;
  for (let date = data.start; date && date < today; date = shiftLocalDay(date, 1)) {
    for (const prayer of prayers) {
      const status = data.days[date]?.[prayer];
      if (status === 'done' || status === 'paid') continue;
      result[prayer].count++;
      if (!result[prayer].oldest) result[prayer].oldest = date;
    }
  }
  return result;
}

export type PrayerChange = {
  date: string;
  prayer: Prayer;
  previous: PrayerStatus | undefined;
  status: PrayerStatus | undefined;
  performed?: string;
};

export function savePrayerChange({ date, prayer, previous, status, performed }: PrayerChange): boolean {
  const today = localDay();
  if (!parseLocalDay(date) || date > today) return false;
  if (performed && (status !== 'paid' || !parseLocalDay(performed) || performed <= date || performed > today)) return false;
  const data = readPrayerData(date);
  const day = { ...data.days[date] };
  if (day[prayer] !== previous || previous === status || date < data.start) return false;
  if (status) day[prayer] = status;
  else delete day[prayer];
  const days = { ...data.days };
  if (Object.keys(day).length) days[date] = day;
  else delete days[date];
  const makeupDates = { ...data.makeupDates };
  const paidOn = { ...makeupDates[date] };
  if (performed) paidOn[prayer] = performed;
  else delete paidOn[prayer];
  if (Object.keys(paidOn).length) makeupDates[date] = paidOn;
  else delete makeupDates[date];
  writeData(prayerKey, JSON.stringify({ ...data, days, makeupDates }));
  return true;
}
