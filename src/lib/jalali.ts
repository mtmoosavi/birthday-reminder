import { digits, getLanguage } from './language';

// Jalali (Shamsi) calendar utilities

const JALALI_MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];

export type JalaliDate = { year: number; month: number; day: number };

const dayMs = 86_400_000;
const calendar = new Intl.DateTimeFormat("en-u-ca-persian", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  timeZone: "UTC",
});
const yearStarts = new Map<number, number>();

function parseJalali(date: Date): JalaliDate {
  const parts = calendar.formatToParts(date);

  const value = (type: "year" | "month" | "day") =>
    Number(parts.find((part) => part.type === type)?.value);

  return { year: value("year"), month: value("month"), day: value("day") };
}

export function toJalali(date: Date): JalaliDate {
  const civilDate = new Date(0);
  civilDate.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
  return parseJalali(civilDate);
}

function firstDayOfYear(year: number): number {
  const cached = yearStarts.get(year);
  if (cached !== undefined) return cached;
  let start = Date.UTC(year + 621, 0, 1) / dayMs;
  let end = Date.UTC(year + 622, 0, 1) / dayMs;
  while (start < end) {
    const middle = Math.floor((start + end) / 2);
    if (parseJalali(new Date(middle * dayMs)).year < year) start = middle + 1;
    else end = middle;
  }
  yearStarts.set(year, start);
  return start;
}

export function daysInJalaliMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || year < 1 || year > 9999 || !Number.isInteger(month) || month < 1 || month > 12) return 0;
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  return firstDayOfYear(year + 1) - firstDayOfYear(year) - 336;
}

export function isValidJalaliDate({ year, month, day }: JalaliDate): boolean {
  return Number.isInteger(day) && day >= 1 && day <= daysInJalaliMonth(year, month);
}

function civilDay({ year, month, day }: JalaliDate): number {
  const monthOffset = month <= 6 ? (month - 1) * 31 : 186 + (month - 7) * 30;
  return firstDayOfYear(year) + monthOffset + day - 1;
}

/** Jalali date to Gregorian local midnight. */
export function jalaliToDate(year: number, month: number, day: number): Date {
  if (!isValidJalaliDate({ year, month, day })) return new Date(NaN);
  const utc = new Date(civilDay({ year, month, day }) * dayMs);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

export function birthdayOccurrence(birthday: JalaliDate, year: number): JalaliDate | null {
  if (!isValidJalaliDate(birthday)) return null;
  const { month, day } = birthday;
  const lastDay = daysInJalaliMonth(year, month);
  return lastDay ? { year, month, day: Math.min(day, lastDay) } : null;
}

export function getDaysUntil(birthday: JalaliDate, today: JalaliDate): number | null {
  const occurrence = birthdayOccurrence(birthday, today.year);
  if (!occurrence) return null;
  const todayDay = civilDay(today);
  const occurrenceDay = civilDay(occurrence);
  if (occurrenceDay >= todayDay) return occurrenceDay - todayDay;
  const next = birthdayOccurrence(birthday, today.year + 1);
  return next ? civilDay(next) - todayDay : null;
}

export function getMonthName(month: number): string {
  const englishMonths = ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'];
  return (getLanguage() === 'en' ? englishMonths : JALALI_MONTHS)[month - 1] || "";
}

export function formatJalaliDate(year: number, month: number, day: number): string {
  return `${digits(day)} ${getMonthName(month)} ${digits(year)}`;
}
