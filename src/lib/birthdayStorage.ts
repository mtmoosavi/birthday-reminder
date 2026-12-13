import { readData, writeData } from './backupStorage';
import type { Birthday } from './notifications';
import type { ReminderSettings } from './settings';

const key = 'birthday-reminders';

function readBirthdays(): unknown[] {
  const parsed: unknown = JSON.parse(readData(key) ?? '[]');
  if (!Array.isArray(parsed)) throw new Error('Invalid birthday storage');
  return parsed;
}

function isBirthday(value: unknown): value is Birthday {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Birthday>;
  return typeof candidate.id === 'string'
    && typeof candidate.name === 'string'
    && typeof candidate.year === 'number'
    && typeof candidate.month === 'number'
    && typeof candidate.day === 'number';
}

function freezeLegacyReminder(birthday: Birthday, defaults: ReminderSettings): Birthday {
  if (birthday.reminderMode) return birthday;
  const reminder = birthday.reminder ?? defaults;
  return { ...birthday, reminderMode: reminder.enabled ? 'custom' : 'off', reminder };
}

// Scheduling must distinguish an empty list from an unreadable one. Otherwise
// a temporary storage error would cancel the user's existing native alarms.
export function readScheduledBirthdays(defaults: ReminderSettings): Birthday[] {
  return readBirthdays().filter(isBirthday).map(birthday => freezeLegacyReminder(birthday, defaults));
}

export function loadBirthdays(defaults: ReminderSettings): Birthday[] {
  try {
    return readScheduledBirthdays(defaults);
  } catch {
    return [];
  }
}

export function migrateBirthdayReminders(defaults: ReminderSettings) {
  const records = readBirthdays();
  const migrated = records.map(record => isBirthday(record) ? freezeLegacyReminder(record, defaults) : record);
  if (migrated.some((record, index) => record !== records[index])) {
    writeData(key, JSON.stringify(migrated));
  }
}

export function updateStoredBirthdays(
  defaults: ReminderSettings,
  update: (birthdays: Birthday[]) => Birthday[] | null,
): Birthday[] | null {
  try {
    const records = readBirthdays();
    const current = records.filter(isBirthday).map(birthday => freezeLegacyReminder(birthday, defaults));
    const next = update(current);
    if (next) {
      const unrecognized = records.filter(record => !isBirthday(record));
      writeData(key, JSON.stringify([...next, ...unrecognized]));
    }
    return next;
  } catch {
    return null;
  }
}
