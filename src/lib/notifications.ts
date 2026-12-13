import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { birthdayOccurrence, jalaliToDate, toJalali, type JalaliDate } from './jalali';
import type { ReminderSettings } from './settings';
import { getLanguage, tr } from './language';
import { birthdayNotificationCopy } from './notificationCopy';
import { ensureNotificationPermission, ensureReminderChannel, runNotificationWork, syncReminderFamily, type PermissionState, type ReminderCandidate } from './reminderSync';

export { ensureNotificationPermission };
export type { PermissionState };

export const isNative = Capacitor.isNativePlatform();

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
  try {
    await ensureReminderChannel('birthday');
  } catch {
    /* channel may already exist or be unavailable on older Android */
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
export function syncScheduledNotifications(birthdays: Birthday[], settings: ReminderSettings) {
  return syncReminderFamily('birthday', now => birthdayCandidates(birthdays, settings, now));
}

export function birthdayCandidates(birthdays: Birthday[], settings: ReminderSettings, now: Date): ReminderCandidate[] {
  const language = getLanguage();
  return birthdays.flatMap(birthday => birthdayReminderTimes(birthday, effectiveBirthdayReminder(birthday, settings), now).map(({ year, offset, when }) => ({
    recordId: birthday.id,
    occurrence: `${year}:${offset}`,
    nextAt: when.getTime(),
    notification: {
      id: notificationId(`${birthday.id}:${year}`, offset),
      ...birthdayNotificationCopy(birthday, offset, language),
      ...(isAndroid ? { channelId: CHANNEL_ID, smallIcon: 'ic_stat_birthday' } : {}),
      schedule: { at: when, allowWhileIdle: true },
      extra: { kind: 'birthday', birthdayId: birthday.id, name: birthday.name, offset, when: when.getTime() },
    },
  })));
}

/** Fire an immediate test notification so the user can confirm it works. */
export async function sendTestNotification(): Promise<boolean> {
  if (!isNative) return false;
  try {
    return await runNotificationWork(async () => {
      const permission = await ensureNotificationPermission();
      if (permission !== 'granted') return false;
      await ensureChannel();
      const used = new Set((await LocalNotifications.getPending()).notifications.map(({ id }) => id));
      let id = notificationId('test', Math.floor(Math.random() * 1000));
      while (used.has(id)) id = (id + 1) % (MAX_ID / 2);
      await LocalNotifications.schedule({
        notifications: [{
          id,
          title: tr('🎂 یادآور تولد فعال است'),
          body: tr('این یک اعلان آزمایشی است — یادآورهای واقعی در زمان مقرر ارسال می‌شوند.'),
          ...(isAndroid ? { channelId: CHANNEL_ID, smallIcon: 'ic_stat_birthday' } : {}),
        }],
      });
      return true;
    });
  } catch {
    return false;
  }
}
