import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';
import { birthdayOccurrence, jalaliToDate, toJalali, type JalaliDate } from './jalali';
import type { ReminderSettings } from './settings';
import { getLanguage, tr } from './language';
import { birthdayNotificationCopy } from './notificationCopy';

export const isNative = Capacitor.isNativePlatform();

export type PermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface Birthday extends JalaliDate {
  id: string;
  name: string;
  note?: string;
  reminder?: ReminderSettings;
  reminderMode?: 'default' | 'custom' | 'off';
}

const CHANNEL_ID = 'birthdays';
const MAX_ID = 2_000_000_000;

const platform = Capacitor.getPlatform();
const isAndroid = platform === 'android';

/**
 * iOS keeps at most 64 pending local notifications and silently drops the
 * overflow, so we schedule the soonest ones. Android is far more generous.
 */
const MAX_PENDING = isAndroid ? 500 : 64;

/** Stable 32-bit-ish integer id derived from a birthday id + offset. */
function notificationId(birthdayId: string, offset: number): number {
  let hash = 0;
  const key = `${birthdayId}#${offset}`;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % (MAX_ID / 2);
}

/** Android notification channel — created once, safe to call repeatedly. */
export async function ensureChannel(): Promise<void> {
  if (!isNative || !isAndroid) return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: tr('یادآور تولد'),
      description: tr('یادآوری روز تولد عزیزان'),
      importance: 5,
      visibility: 1,
      vibration: true,
    });
  } catch {
    /* channel may already exist or be unavailable on older Android */
  }
}

/** Ask for POST_NOTIFICATIONS (Android 13+) and return the resulting state. */
export async function ensureNotificationPermission(): Promise<PermissionState> {
  if (!isNative) return 'unsupported';
  try {
    let status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') {
      status = await LocalNotifications.requestPermissions();
    }
    return (status.display as PermissionState) ?? 'prompt';
  } catch {
    return 'prompt';
  }
}

export async function checkNotificationPermission(): Promise<PermissionState> {
  if (!isNative) return 'unsupported';
  try {
    const status = await LocalNotifications.checkPermissions();
    return (status.display as PermissionState) ?? 'prompt';
  } catch {
    return 'prompt';
  }
}

/**
 * Android 12+ restricts exact alarms. Returns true when the app is allowed
 * to schedule exact-timed notifications.
 */
export async function ensureExactAlarmPermission(): Promise<boolean> {
  if (!isNative) return true;
  try {
    const anyNotif = LocalNotifications as unknown as {
      checkExactNotificationSetting?: () => Promise<{ exact_alarm: string }>;
      changeExactNotificationSetting?: () => Promise<{ exact_alarm: string }>;
    };
    if (typeof anyNotif.checkExactNotificationSetting !== 'function') return true;
    let res = await anyNotif.checkExactNotificationSetting();
    if (res.exact_alarm !== 'granted' && typeof anyNotif.changeExactNotificationSetting === 'function') {
      res = await anyNotif.changeExactNotificationSetting();
    }
    return res.exact_alarm === 'granted';
  } catch {
    return true;
  }
}

export function birthdayReminderTimes(birthday: JalaliDate, reminder: ReminderSettings, now: Date) {
  if (!reminder.enabled) return [];
  const currentYear = toJalali(now).year;
  const times: { year: number; offset: number; when: Date }[] = [];
  for (let year = currentYear; year <= currentYear + 4; year++) {
    const occurrence = birthdayOccurrence(birthday, year);
    if (!occurrence) break;
    const date = jalaliToDate(year, occurrence.month, occurrence.day);
    for (const offset of new Set(reminder.daysBefore)) {
      if (!Number.isInteger(offset) || offset < 0 || offset > 365) continue;
      const when = new Date(date);
      when.setDate(when.getDate() - offset);
      when.setHours(reminder.hour, reminder.minute, 0, 0);
      if (when > now) times.push({ year, offset, when });
    }
  }
  return times.sort((first, second) => first.when.getTime() - second.when.getTime());
}

export function effectiveBirthdayReminder(birthday: Birthday, defaults: ReminderSettings): ReminderSettings {
  if (birthday.reminderMode === 'off') return { ...defaults, enabled: false };
  if (birthday.reminderMode === 'default') return defaults;
  return birthday.reminder ?? defaults;
}

/**
 * Rebuild birthday reminders for the next five Jalali calendar years.
 */
let birthdayQueue: Promise<{ scheduled: number }> = Promise.resolve({ scheduled: 0 });

export function syncScheduledNotifications(
  birthdays: Birthday[],
  settings: ReminderSettings
): Promise<{ scheduled: number }> {
  birthdayQueue = birthdayQueue.catch(() => ({ scheduled: 0 })).then(() => scheduleBirthdays(birthdays, settings));
  return birthdayQueue;
}

async function scheduleBirthdays(birthdays: Birthday[], settings: ReminderSettings): Promise<{ scheduled: number }> {
  if (!isNative) return { scheduled: 0 };

  const { notifications: existing } = await LocalNotifications.getPending();
  const old = existing.filter((entry) => entry.extra?.kind === 'birthday' || (entry.extra?.birthdayId && !entry.extra?.kind));
  if (old.length) await LocalNotifications.cancel({ notifications: old.map(({ id }) => ({ id })) });

  if (birthdays.length === 0 || (await LocalNotifications.checkPermissions()).display !== 'granted') return { scheduled: 0 };
  await ensureChannel();

  const notifications: LocalNotificationSchema[] = [];
  const used = new Set(existing.map(({ id }) => id));
  for (const { id } of old) used.delete(id);
  const now = new Date();
  const language = getLanguage();

  for (const b of birthdays) {
    for (const { year, offset, when } of birthdayReminderTimes(b, effectiveBirthdayReminder(b, settings), now)) {
      let id = notificationId(`${b.id}:${year}`, offset);
      while (used.has(id)) id = (id + 1) % (MAX_ID / 2);
      used.add(id);

      notifications.push({
        id,
        ...birthdayNotificationCopy(b, offset, language),
        ...(isAndroid ? { channelId: CHANNEL_ID, smallIcon: 'ic_stat_birthday' } : {}),
        schedule: { at: when, allowWhileIdle: true },
        extra: { kind: 'birthday', birthdayId: b.id, name: b.name, offset, when: when.getTime() },
      });
    }
  }

  if (!notifications.length) return { scheduled: 0 };

  // Keep the soonest reminders so iOS never has to drop them for us.
  notifications.sort((a, b) => Number(a.extra?.when ?? 0) - Number(b.extra?.when ?? 0));
  const available = isAndroid ? MAX_PENDING : Math.max(0, MAX_PENDING - (await LocalNotifications.getPending()).notifications.length);
  const pending = notifications.slice(0, available);
  if (pending.length) await LocalNotifications.schedule({ notifications: pending });
  return { scheduled: pending.length };
}

/** Fire an immediate test notification so the user can confirm it works. */
export async function sendTestNotification(): Promise<boolean> {
  if (!isNative) return false;
  try {
    const permission = await ensureNotificationPermission();
    if (permission !== 'granted') return false;
    await ensureChannel();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notificationId('test', Math.floor(Math.random() * 1000)),
          title: tr('🎂 یادآور تولد فعال است'),
          body: tr('این یک اعلان آزمایشی است — یادآورهای واقعی در زمان مقرر ارسال می‌شوند.'),
          ...(isAndroid ? { channelId: CHANNEL_ID, smallIcon: 'ic_stat_birthday' } : {}),
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}
