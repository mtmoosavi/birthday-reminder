import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';
import { jalaliToDate, toJalali } from './jalali';
import type { ReminderSettings } from './settings';

export const isNative = Capacitor.isNativePlatform();

export type PermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface Birthday {
  id: string;
  name: string;
  year: number;
  month: number;
  day: number;
  note?: string;
  reminder?: ReminderSettings;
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
      name: 'یادآور تولد',
      description: 'یادآوری روز تولد عزیزان',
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

export async function cancelAllNotifications(): Promise<void> {
  if (!isNative) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) {
      const birthdays = pending.notifications.filter((n) => n.extra?.kind === 'birthday' || (n.extra?.birthdayId && !n.extra?.kind));
      if (birthdays.length) await LocalNotifications.cancel({ notifications: birthdays.map((n) => ({ id: n.id })) });
    }
  } catch {
    /* nothing scheduled */
  }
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

  await ensureChannel();
  await cancelAllNotifications();

  if (birthdays.length === 0) return { scheduled: 0 };

  const notifications: LocalNotificationSchema[] = [];
  const seen = new Set<number>();

  for (const b of birthdays) {
    const reminder = b.reminder ?? settings;
    if (!reminder.enabled) continue;
    for (const offset of reminder.daysBefore) {
      for (let year = toJalali(new Date()).year; year <= toJalali(new Date()).year + 4; year++) {
      const when = jalaliToDate(year, b.month, b.day);
      when.setDate(when.getDate() - offset);
      when.setHours(reminder.hour, reminder.minute, 0, 0);
      if (when.getTime() <= Date.now()) continue;

      const id = notificationId(`${b.id}:${year}`, offset);
      if (seen.has(id)) continue;
      seen.add(id);

      const title =
        offset === 0 ? `🎉 امروز تولد ${b.name} است!` : `🎂 تولد ${b.name} نزدیک است`;
      const fallbackBody =
        offset === 0
          ? `امروز تولد ${b.name} است — تبریک بگو!`
          : offset === 1
            ? `فردا تولد ${b.name} است — فراموش نکن!`
            : `${offset} روز تا تولد ${b.name} باقی مانده.`;
      const body = b.note?.trim() || fallbackBody;

      notifications.push({
        id,
        title,
        body,
        ...(isAndroid ? { channelId: CHANNEL_ID, smallIcon: 'ic_stat_birthday' } : {}),
        schedule: { at: when, allowWhileIdle: true },
        extra: { kind: 'birthday', birthdayId: b.id, name: b.name, offset, when: when.getTime() },
      });
      }
    }
  }

  if (!notifications.length) return { scheduled: 0 };

  // Keep the soonest reminders so iOS never has to drop them for us.
  notifications.sort((a, b) => Number(a.extra?.when ?? 0) - Number(b.extra?.when ?? 0));
  try {
    const existing = await LocalNotifications.getPending();
    const available = isAndroid ? MAX_PENDING : Math.max(0, MAX_PENDING - existing.notifications.length);
    const pending = notifications.slice(0, available);
    if (!pending.length) return { scheduled: 0 };
    await LocalNotifications.schedule({ notifications: pending });
    return { scheduled: pending.length };
  } catch {
    return { scheduled: 0 };
  }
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
          title: '🎂 یادآور تولد فعال است',
          body: 'این یک اعلان آزمایشی است — یادآورهای واقعی در زمان مقرر ارسال می‌شوند.',
          ...(isAndroid ? { channelId: CHANNEL_ID, smallIcon: 'ic_stat_birthday' } : {}),
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}
